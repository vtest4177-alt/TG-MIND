import {
  AutoModelForImageTextToText,
  AutoProcessor,
  env,
  pipeline,
  RawImage,
  TextStreamer,
} from '@huggingface/transformers';

env.allowLocalModels = false;
env.useBrowserCache = true;

type TextPipelineInstance = Awaited<ReturnType<typeof pipeline<'text-generation'>>>;
type VisionModelInstance = Awaited<ReturnType<typeof AutoModelForImageTextToText.from_pretrained>>;
type ProcessorInstance = Awaited<ReturnType<typeof AutoProcessor.from_pretrained>>;

const textPipelines = new Map<string, TextPipelineInstance>();
const visionModels = new Map<string, { model: VisionModelInstance; processor: ProcessorInstance }>();

async function hasWebGpu(): Promise<boolean> {
  const nav = self.navigator as Navigator & { gpu?: { requestAdapter: () => Promise<unknown> } };
  if (!nav?.gpu) return false;
  try {
    const adapter = await nav.gpu.requestAdapter();
    return Boolean(adapter);
  } catch {
    return false;
  }
}

self.addEventListener('message', async (event: MessageEvent) => {
  const data = event.data as
    | {
        type: 'load';
        requestId: string;
        hfModelId: string;
        task: 'vision-to-text' | 'text-generation';
      }
    | {
        type: 'generate';
        requestId: string;
        hfModelId: string;
        task: 'vision-to-text' | 'text-generation';
        prompt: string;
        systemInstruction?: string;
        imageDataUrl?: string;
        temperature: number;
        maxTokens: number;
      };

  const { requestId } = data;

  try {
    const useGpu = await hasWebGpu();
    const device = useGpu ? 'webgpu' : 'wasm';

    const onProgress = (info: Record<string, unknown>) => {
      const status = typeof info.status === 'string' ? info.status : 'downloading';
      const file = typeof info.file === 'string' ? info.file : data.hfModelId;
      const progress = typeof info.progress === 'number' ? info.progress : 0;
      self.postMessage({ type: 'progress', requestId, file, progress, status });
    };

    if (data.type === 'load') {
      if (data.task === 'vision-to-text') {
        if (!visionModels.has(data.hfModelId)) {
          const [processor, model] = await Promise.all([
            AutoProcessor.from_pretrained(data.hfModelId, { progress_callback: onProgress }),
            AutoModelForImageTextToText.from_pretrained(data.hfModelId, {
              dtype: useGpu
                ? { embed_tokens: 'fp16', vision_encoder: 'q4', decoder_model_merged: 'q4' }
                : 'q4',
              device,
              progress_callback: onProgress,
            }),
          ]);
          visionModels.set(data.hfModelId, { model, processor });
        }
      } else {
        if (!textPipelines.has(data.hfModelId)) {
          const generator = await pipeline('text-generation', data.hfModelId, {
            dtype: 'q4',
            device,
            progress_callback: onProgress,
          });
          textPipelines.set(data.hfModelId, generator);
        }
      }

      self.postMessage({
        type: 'loaded',
        requestId,
        hfModelId: data.hfModelId,
        hardware: useGpu ? 'WebGPU' : 'WASM',
      });
      return;
    }

    if (data.type === 'generate') {
      const startTime = performance.now();
      let accumulated = '';

      if (data.task === 'vision-to-text') {
        const entry = visionModels.get(data.hfModelId);
        if (!entry) {
          throw new Error('Model is not downloaded yet. Click Download & Load first.');
        }
        const { model, processor } = entry;
        const effectivePrompt = data.systemInstruction
          ? `${data.systemInstruction}\n\nProblem:\n${data.prompt}`
          : data.prompt;

        const messages = [
          {
            role: 'user',
            content: data.imageDataUrl
              ? [{ type: 'image' }, { type: 'text', text: effectivePrompt }]
              : [{ type: 'text', text: effectivePrompt }],
          },
        ];

        const formattedText = processor.apply_chat_template(messages, {
          add_generation_prompt: true,
        });

        const inputs = data.imageDataUrl
          ? await processor(formattedText, [await RawImage.read(data.imageDataUrl)])
          : await processor(formattedText);

        const streamer = processor.tokenizer
          ? new TextStreamer(processor.tokenizer, {
              skip_prompt: true,
              skip_special_tokens: true,
              callback_function: (tok: string) => {
                accumulated += tok;
                self.postMessage({ type: 'token', requestId, text: accumulated });
              },
            })
          : undefined;

        const outputs = await model.generate({
          ...inputs,
          max_new_tokens: data.maxTokens,
          do_sample: data.temperature > 0.05,
          temperature: Math.max(data.temperature, 0.1),
          ...(streamer ? { streamer } : {}),
        });

        if (!accumulated.trim() && Array.isArray(outputs)) {
          const decoded = processor.batch_decode(outputs, { skip_special_tokens: true });
          accumulated = Array.isArray(decoded) ? decoded.join('\n') : String(decoded);
        }
      } else {
        const generator = textPipelines.get(data.hfModelId);
        if (!generator) {
          throw new Error('Model is not downloaded yet. Click Download & Load first.');
        }

        const chatMessages = [
          {
            role: 'system',
            content:
              data.systemInstruction ||
              'You are TG MIND AI, a concise and helpful offline assistant.',
          },
          { role: 'user', content: data.prompt },
        ];

        const streamer = new TextStreamer(generator.tokenizer, {
          skip_prompt: true,
          skip_special_tokens: true,
          callback_function: (tok: string) => {
            accumulated += tok;
            self.postMessage({ type: 'token', requestId, text: accumulated });
          },
        });

        const result = await generator(chatMessages, {
          max_new_tokens: data.maxTokens,
          do_sample: data.temperature > 0.05,
          temperature: Math.max(data.temperature, 0.1),
          streamer,
        });

        if (!accumulated.trim() && Array.isArray(result) && result.length > 0) {
          const first = result[0] as { generated_text?: unknown };
          if (Array.isArray(first.generated_text)) {
            const last = first.generated_text[first.generated_text.length - 1] as {
              content?: string;
            };
            accumulated = last?.content ?? '';
          } else if (typeof first.generated_text === 'string') {
            accumulated = first.generated_text;
          }
        }
      }

      const durationMs = Math.max(1, Math.round(performance.now() - startTime));
      const approxTokens = Math.max(1, Math.round(accumulated.length / 4));
      const tokensPerSec = Number(((approxTokens / durationMs) * 1000).toFixed(1));

      self.postMessage({
        type: 'complete',
        requestId,
        text: accumulated.trim() || 'Model returned an empty response.',
        durationMs,
        tokensPerSec,
      });
    }
  } catch (err) {
    self.postMessage({
      type: 'error',
      requestId,
      message: err instanceof Error ? err.message : String(err),
    });
  }
});
