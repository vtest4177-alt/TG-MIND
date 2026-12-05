import type { ChatAttachment } from '../types/studio';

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

let workerInstance: Worker | null = null;
const loadedBrowserModelIds = new Set<string>();

function getWorker(): Worker {
  if (!workerInstance) {
    workerInstance = new Worker(new URL('../workers/aiWorker.ts', import.meta.url), {
      type: 'module',
    });
  }
  return workerInstance;
}

export function isBrowserModelLoaded(hfModelId: string): boolean {
  return loadedBrowserModelIds.has(hfModelId);
}

export async function downloadAndLoadBrowserModel(params: {
  hfModelId: string;
  task: 'vision-to-text' | 'text-generation';
  onProgress: (p: ModelLoadProgress) => void;
}): Promise<{ hardware: string }> {
  const { hfModelId, task, onProgress } = params;
  const worker = getWorker();
  const requestId = `load-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  return new Promise((resolve, reject) => {
    const handleMessage = (event: MessageEvent) => {
      const msg = event.data as {
        type: string;
        requestId: string;
        file?: string;
        progress?: number;
        status?: string;
        hardware?: string;
        message?: string;
      };
      if (msg.requestId !== requestId) return;

      if (msg.type === 'progress') {
        onProgress({
          file: msg.file ?? hfModelId,
          progress: msg.progress ?? 0,
          status: msg.status ?? 'downloading',
        });
      } else if (msg.type === 'loaded') {
        worker.removeEventListener('message', handleMessage);
        loadedBrowserModelIds.add(hfModelId);
        resolve({ hardware: msg.hardware ?? 'WASM' });
      } else if (msg.type === 'error') {
        worker.removeEventListener('message', handleMessage);
        reject(new Error(msg.message ?? 'Failed to download/load model.'));
      }
    };

    worker.addEventListener('message', handleMessage);
    worker.postMessage({ type: 'load', requestId, hfModelId, task });
  });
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
    onToken,
  } = params;

  const worker = getWorker();
  const requestId = `gen-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  return new Promise((resolve, reject) => {
    const onAbort = () => {
      worker.removeEventListener('message', handleMessage);
      reject(new DOMException('Aborted', 'AbortError'));
    };

    if (signal.aborted) {
      onAbort();
      return;
    }
    signal.addEventListener('abort', onAbort, { once: true });

    const handleMessage = (event: MessageEvent) => {
      const msg = event.data as {
        type: string;
        requestId: string;
        text?: string;
        durationMs?: number;
        tokensPerSec?: number;
        message?: string;
      };
      if (msg.requestId !== requestId) return;

      if (msg.type === 'token' && msg.text) {
        onToken(msg.text);
      } else if (msg.type === 'complete') {
        signal.removeEventListener('abort', onAbort);
        worker.removeEventListener('message', handleMessage);
        resolve({
          text: msg.text ?? '',
          durationMs: msg.durationMs ?? 1,
          tokensPerSec: msg.tokensPerSec ?? 0,
        });
      } else if (msg.type === 'error') {
        signal.removeEventListener('abort', onAbort);
        worker.removeEventListener('message', handleMessage);
        reject(new Error(msg.message ?? 'Inference failed.'));
      }
    };

    worker.addEventListener('message', handleMessage);
    worker.postMessage({
      type: 'generate',
      requestId,
      hfModelId,
      task,
      prompt,
      systemInstruction,
      imageDataUrl: attachment?.dataUrl,
      temperature,
      maxTokens,
    });
  });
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
