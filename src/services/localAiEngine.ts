import {
  AutoModelForImageTextToText,
  AutoProcessor,
  env,
  pipeline,
  RawImage,
  TextStreamer,
} from '@huggingface/transformers';
import type { ChatAttachment } from '../types/studio';

env.allowLocalModels = false;
env.useBrowserCache = true;

export interface ModelLoadProgress {
  file: string;
  progress: number;
  status: string;
}

export interface GenerationResult {
  text: string;
  durationMs: number;
  tokensPerSec: number;
}

type TextPipelineInstance = Awaited<ReturnType<typeof pipeline<'text-generation'>>>;
type VisionModelInstance = Awaited<ReturnType<typeof AutoModelForImageTextToText.from_pretrained>>;
type ProcessorInstance = Awaited<ReturnType<typeof AutoProcessor.from_pretrained>>;

const loadedTextPipelines = new Map<string, TextPipelineInstance>();
const loadedVisionModels = new Map<
  string,
  { model: VisionModelInstance; processor: ProcessorInstance }
>();

export async function detectWebGpuSupport(): Promise<boolean> {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { gpu?: { requestAdapter: () => Promise<unknown> } };
  if (!nav.gpu) return false;
  try {
    const adapter = await nav.gpu.requestAdapter();
    return Boolean(adapter);
  } catch {
    return false;
  }
}

export async function runBrowserLocalInference(params: {
  hfModelId: string;
  task: 'vision-to-text' | 'text-generation';
  prompt: string;
  systemInstruction?: string;
  attachment?: ChatAttachment;
  temperature: number;
  maxTokens: number;
  signal: AbortSignal;
  onProgress: (p: ModelLoadProgress) => void;
  onToken: (partialText: string) => void;
}): Promise<GenerationResult> {
  const {
    hfModelId,
    task,
    prompt,
    systemInstruction,
    attachment,
    temperature,
    maxTokens,
    signal,
    onProgress,
    onToken,
  } = params;

  const hasWebGpu = await detectWebGpuSupport();
  const device = hasWebGpu ? 'webgpu' : 'wasm';
  const dtype = hasWebGpu ? 'q4' : 'q4';

  const progressCallback = (info: Record<string, unknown>) => {
    const status = typeof info.status === 'string' ? info.status : 'loading';
    const file = typeof info.file === 'string' ? info.file : hfModelId;
    const progress = typeof info.progress === 'number' ? info.progress : 0;
    onProgress({ file, progress, status });
  };

  if (task === 'vision-to-text') {
    let cached = loadedVisionModels.get(hfModelId);
    if (!cached) {
      const [processor, model] = await Promise.all([
        AutoProcessor.from_pretrained(hfModelId, {
          progress_callback: progressCallback,
        }),
        AutoModelForImageTextToText.from_pretrained(hfModelId, {
          dtype: hasWebGpu ? { embed_tokens: 'fp16', vision_encoder: 'q4', decoder_model_merged: 'q4' } : 'q4',
          device,
          progress_callback: progressCallback,
        }),
      ]);
      cached = { model, processor };
      loadedVisionModels.set(hfModelId, cached);
    }

    if (signal.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    const { model, processor } = cached;
    const effectivePrompt = systemInstruction
      ? `${systemInstruction}\n\nProblem:\n${prompt}`
      : prompt;
    const messages = [
      {
        role: 'user',
        content: attachment
          ? [{ type: 'image' }, { type: 'text', text: effectivePrompt }]
          : [{ type: 'text', text: effectivePrompt }],
      },
    ];

    const formattedText = processor.apply_chat_template(messages, {
      add_generation_prompt: true,
    });

    const inputs = attachment
      ? await processor(formattedText, [await RawImage.read(attachment.dataUrl)])
      : await processor(formattedText);

    let accumulated = '';
    const startTime = performance.now();

    const streamer = processor.tokenizer
      ? new TextStreamer(processor.tokenizer, {
          skip_prompt: true,
          skip_special_tokens: true,
          callback_function: (tokenText: string) => {
            if (signal.aborted) return;
            accumulated += tokenText;
            onToken(accumulated);
          },
        })
      : undefined;

    const outputs = await model.generate({
      ...inputs,
      max_new_tokens: maxTokens,
      do_sample: temperature > 0.05,
      temperature: Math.max(temperature, 0.1),
      ...(streamer ? { streamer } : {}),
    });

    const durationMs = Math.max(1, Math.round(performance.now() - startTime));
    if (!accumulated.trim() && Array.isArray(outputs)) {
      const decoded = processor.batch_decode(outputs, { skip_special_tokens: true });
      accumulated = Array.isArray(decoded) ? decoded.join('\n') : String(decoded);
    }

    const approxTokens = Math.max(1, Math.round(accumulated.length / 4));
    const tokensPerSec = Number(((approxTokens / durationMs) * 1000).toFixed(1));

    return {
      text: accumulated.trim() || 'Model returned an empty response.',
      durationMs,
      tokensPerSec,
    };
  }

  // Text-generation pipeline
  let generator = loadedTextPipelines.get(hfModelId);
  if (!generator) {
    generator = await pipeline('text-generation', hfModelId, {
      dtype,
      device,
      progress_callback: progressCallback,
    });
    loadedTextPipelines.set(hfModelId, generator);
  }

  if (signal.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }

  const chatMessages = [
    {
      role: 'system',
      content:
        systemInstruction ||
        'You are a concise, helpful offline AI assistant running locally.',
    },
    { role: 'user', content: prompt },
  ];

  let accumulated = '';
  const startTime = performance.now();

  const streamer = new TextStreamer(generator.tokenizer, {
    skip_prompt: true,
    skip_special_tokens: true,
    callback_function: (tokenText: string) => {
      if (signal.aborted) return;
      accumulated += tokenText;
      onToken(accumulated);
    },
  });

  const result = await generator(chatMessages, {
    max_new_tokens: maxTokens,
    do_sample: temperature > 0.05,
    temperature: Math.max(temperature, 0.1),
    streamer,
  });

  const durationMs = Math.max(1, Math.round(performance.now() - startTime));

  if (!accumulated.trim() && Array.isArray(result) && result.length > 0) {
    const first = result[0] as { generated_text?: unknown };
    if (Array.isArray(first.generated_text)) {
      const lastMsg = first.generated_text[first.generated_text.length - 1] as {
        content?: string;
      };
      accumulated = lastMsg?.content ?? '';
    } else if (typeof first.generated_text === 'string') {
      accumulated = first.generated_text;
    }
  }

  const approxTokens = Math.max(1, Math.round(accumulated.length / 4));
  const tokensPerSec = Number(((approxTokens / durationMs) * 1000).toFixed(1));

  return {
    text: accumulated.trim() || 'Model returned an empty response.',
    durationMs,
    tokensPerSec,
  };
}

export async function fetchOllamaModels(baseUrl: string): Promise<string[]> {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const res = await fetch(`${cleanBase}/api/tags`);
  if (!res.ok) {
    throw new Error(`Ollama returned HTTP ${res.status}`);
  }
  const data = (await res.json()) as { models?: Array<{ name: string }> };
  return (data.models ?? []).map((m) => m.name);
}

export async function runOllamaInference(params: {
  baseUrl: string;
  modelName: string;
  prompt: string;
  systemInstruction?: string;
  attachment?: ChatAttachment;
  temperature: number;
  maxTokens: number;
  signal: AbortSignal;
  onToken: (partialText: string) => void;
}): Promise<GenerationResult> {
  const {
    baseUrl,
    modelName,
    prompt,
    systemInstruction,
    attachment,
    temperature,
    maxTokens,
    signal,
    onToken,
  } = params;

  const cleanBase = baseUrl.replace(/\/+$/, '');
  const images = attachment
    ? [attachment.dataUrl.replace(/^data:image\/[a-zA-Z+]+;base64,/, '')]
    : undefined;

  const startTime = performance.now();
  const res = await fetch(`${cleanBase}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      model: modelName,
      stream: true,
      options: {
        temperature,
        num_predict: maxTokens,
      },
      messages: [
        ...(systemInstruction ? [{ role: 'system', content: systemInstruction }] : []),
        {
          role: 'user',
          content: prompt,
          ...(images ? { images } : {}),
        },
      ],
    }),
  });

  if (!res.ok || !res.body) {
    throw new Error(`Ollama chat error (HTTP ${res.status})`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let accumulated = '';
  let evalCount = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    const chunk = decoder.decode(value, { stream: true });
    for (const line of chunk.split('\n')) {
      if (!line.trim()) continue;
      try {
        const parsed = JSON.parse(line) as {
          message?: { content?: string };
          eval_count?: number;
        };
        if (parsed.message?.content) {
          accumulated += parsed.message.content;
          onToken(accumulated);
        }
        if (typeof parsed.eval_count === 'number') {
          evalCount = parsed.eval_count;
        }
      } catch {
        // Ignore partial NDJSON line
      }
    }
  }

  const durationMs = Math.max(1, Math.round(performance.now() - startTime));
  const finalTokens = evalCount || Math.max(1, Math.round(accumulated.length / 4));
  const tokensPerSec = Number(((finalTokens / durationMs) * 1000).toFixed(1));

  return {
    text: accumulated.trim() || 'Empty Ollama response.',
    durationMs,
    tokensPerSec,
  };
}
