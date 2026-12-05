import React, { useEffect, useRef, useState } from 'react';
import {
  Calculator,
  ImagePlus,
  RefreshCw,
  Send,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { BROWSER_MODELS } from '../data/modelsCatalog';
import {
  detectWebGpuSupport,
  fetchOllamaModels,
  ModelLoadProgress,
  runBrowserLocalInference,
  runOllamaInference,
} from '../services/localAiEngine';
import { ChatAttachment, ChatMessage, InferenceBackendMode } from '../types/studio';

interface LiveStudioViewProps {
  initialPreset?: 'general' | 'vision' | 'gauthmath';
}

const GAUTHMATH_SYSTEM_PROMPT =
  'You are Gauthmath AI inside TG MIND AI. Solve math, physics, and homework questions clearly in numbered step-by-step format:\n1. Identify the given equation or problem.\n2. Show each calculation step cleanly.\n3. State the Final Answer clearly at the bottom.';

const MATH_SYMBOLS = ['√', 'x²', 'π', '∫', '∑', '÷', '×', '±', '=', '≠'];

function createSampleMathImage(): ChatAttachment {
  const canvas = document.createElement('canvas');
  canvas.width = 560;
  canvas.height = 300;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    for (let y = 55; y < 280; y += 45) {
      ctx.beginPath();
      ctx.moveTo(24, y);
      ctx.lineTo(536, y);
      ctx.stroke();
    }

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('Homework Math Problem (Snap & Solve)', 32, 42);

    ctx.font = 'bold 28px monospace';
    ctx.fillStyle = '#1e293b';
    ctx.fillText('Solve for x:', 42, 118);
    ctx.fillStyle = '#0b57d0';
    ctx.fillText('2x² - 8x + 6 = 0', 42, 168);

    ctx.font = '18px monospace';
    ctx.fillStyle = '#334155';
    ctx.fillText('Show step-by-step factorization.', 42, 226);
  }
  return {
    name: 'math_homework_photo.png',
    mimeType: 'image/png',
    dataUrl: canvas.toDataURL('image/png'),
  };
}

export const LiveStudioView: React.FC<LiveStudioViewProps> = ({
  initialPreset = 'gauthmath',
}) => {
  const [backendMode, setBackendMode] = useState<InferenceBackendMode>('browser-local');
  const [solverMode, setSolverMode] = useState<'general' | 'gauthmath'>(
    initialPreset === 'general' ? 'general' : 'gauthmath'
  );
  const [selectedBrowserModelId, setSelectedBrowserModelId] = useState<string>(
    initialPreset === 'vision' || initialPreset === 'gauthmath'
      ? BROWSER_MODELS[0].id
      : BROWSER_MODELS[1].id
  );
  const [ollamaUrl, setOllamaUrl] = useState<string>('http://localhost:11434');
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const [selectedOllamaModel, setSelectedOllamaModel] = useState<string>('gemma3:4b');
  const [ollamaError, setOllamaError] = useState<string | null>(null);

  const [hasWebGpu, setHasWebGpu] = useState<boolean | null>(null);
  const [temperature, setTemperature] = useState<number>(0.3);
  const [maxTokens, setMaxTokens] = useState<number>(320);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [promptInput, setPromptInput] = useState<string>('');
  const [attachment, setAttachment] = useState<ChatAttachment | undefined>(undefined);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [loadProgress, setLoadProgress] = useState<ModelLoadProgress | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSolverMode(initialPreset === 'gauthmath' ? 'gauthmath' : 'general');
    setSelectedBrowserModelId(
      initialPreset === 'general' ? BROWSER_MODELS[1].id : BROWSER_MODELS[0].id
    );
  }, [initialPreset]);

  useEffect(() => {
    detectWebGpuSupport().then(setHasWebGpu);
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isGenerating]);

  const activeBrowserModel =
    BROWSER_MODELS.find((m) => m.id === selectedBrowserModelId) ?? BROWSER_MODELS[0];

  const handleLoadOllamaModels = async () => {
    setOllamaError(null);
    try {
      const list = await fetchOllamaModels(ollamaUrl);
      setOllamaModels(list);
      if (list.length > 0 && !list.includes(selectedOllamaModel)) {
        setSelectedOllamaModel(list[0]);
      }
      if (list.length === 0) {
        setOllamaError('Connected to Ollama, but no local models are pulled yet.');
      }
    } catch (err) {
      setOllamaError(
        err instanceof Error
          ? `Could not reach Ollama at ${ollamaUrl} (${err.message}). Make sure Ollama is running with OLLAMA_ORIGINS="*".`
          : 'Could not connect to local Ollama server.'
      );
    }
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAttachment({
          name: file.name,
          mimeType: file.type || 'image/png',
          dataUrl: reader.result,
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSend = async (
    overridePrompt?: string,
    overrideAttachment?: ChatAttachment,
    overrideSolver?: 'general' | 'gauthmath'
  ) => {
    const text = (overridePrompt ?? promptInput).trim();
    const img = overrideAttachment ?? attachment;
    const activeSolver = overrideSolver ?? solverMode;
    if (!text || isGenerating) return;

    setErrorMessage(null);
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: text,
      attachment: img,
      createdAt: Date.now(),
    };

    const assistantId = `assistant-${Date.now()}`;
    const activeModelLabel =
      backendMode === 'browser-local' ? activeBrowserModel.name : selectedOllamaModel;
    const systemInstruction =
      activeSolver === 'gauthmath' ? GAUTHMATH_SYSTEM_PROMPT : undefined;

    setMessages((prev) => [
      ...prev,
      userMsg,
      {
        id: assistantId,
        role: 'assistant',
        content: '',
        modelName:
          activeSolver === 'gauthmath'
            ? `${activeModelLabel} · Gauthmath Solver`
            : activeModelLabel,
        createdAt: Date.now(),
      },
    ]);

    if (!overridePrompt) setPromptInput('');
    if (!overrideAttachment) setAttachment(undefined);

    const controller = new AbortController();
    abortRef.current = controller;
    setIsGenerating(true);

    try {
      const result =
        backendMode === 'browser-local'
          ? await runBrowserLocalInference({
              hfModelId: activeBrowserModel.hfModelId,
              task: activeBrowserModel.task,
              prompt: text,
              systemInstruction,
              attachment: img,
              temperature,
              maxTokens,
              signal: controller.signal,
              onProgress: (p) => setLoadProgress(p),
              onToken: (partial) => {
                setLoadProgress(null);
                setMessages((prev) =>
                  prev.map((m) => (m.id === assistantId ? { ...m, content: partial } : m))
                );
              },
            })
          : await runOllamaInference({
              baseUrl: ollamaUrl,
              modelName: selectedOllamaModel,
              prompt: text,
              systemInstruction,
              attachment: img,
              temperature,
              maxTokens,
              signal: controller.signal,
              onToken: (partial) => {
                setMessages((prev) =>
                  prev.map((m) => (m.id === assistantId ? { ...m, content: partial } : m))
                );
              },
            });

      setLoadProgress(null);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                content: result.text,
                durationMs: result.durationMs,
                tokensPerSec: result.tokensPerSec,
              }
            : m
        )
      );
    } catch (err) {
      setLoadProgress(null);
      if (err instanceof DOMException && err.name === 'AbortError') {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId && !m.content
              ? { ...m, content: 'Generation stopped by user.' }
              : m
          )
        );
      } else {
        const msg = err instanceof Error ? err.message : 'Inference failed.';
        setErrorMessage(msg);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, content: `Inference error: ${msg}` } : m
          )
        );
      }
    } finally {
      setIsGenerating(false);
      abortRef.current = null;
    }
  };

  const handleStop = () => {
    abortRef.current?.abort();
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* Left Configuration Column */}
      <aside className="lg:col-span-4 bg-white dark:bg-[#161B22] border border-[#E1E5EC] dark:border-[#262C36] rounded-3xl p-5 flex flex-col gap-5">
        <div>
          <h2 className="text-base font-semibold text-[#1F2328] dark:text-[#E6EDF3]">
            Edge Runtime Controls
          </h2>
          <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6] mt-1">
            Switch between Gauthmath step-by-step solving and general multimodal AI chat.
          </p>
        </div>

        {/* Assistant Mode Switch */}
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-[#444746] dark:text-[#B4BEC8]">
            Assistant Mode
          </span>
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#F1F4F9] dark:bg-[#0E1117] rounded-xl">
            <button
              type="button"
              onClick={() => setSolverMode('gauthmath')}
              className={`px-3 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap flex items-center justify-center gap-1.5 ${
                solverMode === 'gauthmath'
                  ? 'bg-[#0B57D0] dark:bg-[#A8C7FA] text-white dark:text-[#062E6F] font-semibold'
                  : 'text-[#5F6368] dark:text-[#9AA0A6] hover:text-[#1F2328] dark:hover:text-[#E6EDF3]'
              }`}
            >
              <Calculator className="w-3.5 h-3.5" />
              Gauthmath AI
            </button>
            <button
              type="button"
              onClick={() => setSolverMode('general')}
              className={`px-3 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                solverMode === 'general'
                  ? 'bg-[#0B57D0] dark:bg-[#A8C7FA] text-white dark:text-[#062E6F] font-semibold'
                  : 'text-[#5F6368] dark:text-[#9AA0A6] hover:text-[#1F2328] dark:hover:text-[#E6EDF3]'
              }`}
            >
              General Chat
            </button>
          </div>
        </div>

        {/* Runtime Mode Switch */}
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-[#444746] dark:text-[#B4BEC8]">
            Execution Engine
          </span>
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#F1F4F9] dark:bg-[#0E1117] rounded-xl">
            <button
              type="button"
              onClick={() => setBackendMode('browser-local')}
              className={`px-3 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                backendMode === 'browser-local'
                  ? 'bg-white dark:bg-[#21262D] text-[#1F2328] dark:text-[#E6EDF3] font-semibold shadow-xs'
                  : 'text-[#5F6368] dark:text-[#9AA0A6]'
              }`}
            >
              Browser AI
            </button>
            <button
              type="button"
              onClick={() => setBackendMode('ollama-local')}
              className={`px-3 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                backendMode === 'ollama-local'
                  ? 'bg-white dark:bg-[#21262D] text-[#1F2328] dark:text-[#E6EDF3] font-semibold shadow-xs'
                  : 'text-[#5F6368] dark:text-[#9AA0A6]'
              }`}
            >
              Local Ollama
            </button>
          </div>
        </div>

        {backendMode === 'browser-local' ? (
          <div className="flex flex-col gap-3">
            <label
              className="text-xs font-medium text-[#444746] dark:text-[#B4BEC8]"
              htmlFor="browser-model-select"
            >
              In-Browser Cached Model
            </label>
            <select
              id="browser-model-select"
              value={selectedBrowserModelId}
              onChange={(e) => setSelectedBrowserModelId(e.target.value)}
              className="w-full bg-[#F8FAFD] dark:bg-[#0E1117] border border-[#E1E5EC] dark:border-[#262C36] rounded-xl px-3 py-2.5 text-sm text-[#1F2328] dark:text-[#E6EDF3] focus:outline-none focus:border-[#0B57D0]"
            >
              {BROWSER_MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} (~{m.approxSizeMb} MB)
                </option>
              ))}
            </select>
            <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6] leading-relaxed">
              {activeBrowserModel.summary}
            </p>
            <div className="text-xs font-mono tabular-nums text-[#5F6368] dark:text-[#9AA0A6] pt-2 border-t border-[#E1E5EC] dark:border-[#262C36]">
              Hardware:{' '}
              {hasWebGpu === null
                ? 'Checking WebGPU...'
                : hasWebGpu
                  ? 'WebGPU Accelerated'
                  : 'WASM CPU Fallback'}{' '}
              · {activeBrowserModel.supportsVision ? 'Vision + Text' : 'Text Only'}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <label
              className="text-xs font-medium text-[#444746] dark:text-[#B4BEC8]"
              htmlFor="ollama-url-input"
            >
              Ollama Endpoint URL
            </label>
            <div className="flex gap-2">
              <input
                id="ollama-url-input"
                type="url"
                value={ollamaUrl}
                onChange={(e) => setOllamaUrl(e.target.value)}
                className="flex-1 min-w-0 bg-[#F8FAFD] dark:bg-[#0E1117] border border-[#E1E5EC] dark:border-[#262C36] rounded-xl px-3 py-2 text-xs font-mono text-[#1F2328] dark:text-[#E6EDF3] focus:outline-none focus:border-[#0B57D0]"
              />
              <button
                type="button"
                onClick={handleLoadOllamaModels}
                className="px-3 py-2 bg-[#F1F4F9] dark:bg-[#21262D] border border-[#E1E5EC] dark:border-[#30363D] rounded-xl text-xs text-[#1F2328] dark:text-[#E6EDF3] flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Scan
              </button>
            </div>
            <label
              className="text-xs font-medium text-[#444746] dark:text-[#B4BEC8]"
              htmlFor="ollama-model-input"
            >
              Ollama Model Tag
            </label>
            {ollamaModels.length > 0 ? (
              <select
                id="ollama-model-input"
                value={selectedOllamaModel}
                onChange={(e) => setSelectedOllamaModel(e.target.value)}
                className="w-full bg-[#F8FAFD] dark:bg-[#0E1117] border border-[#E1E5EC] dark:border-[#262C36] rounded-xl px-3 py-2 text-sm font-mono text-[#1F2328] dark:text-[#E6EDF3] focus:outline-none focus:border-[#0B57D0]"
              >
                {ollamaModels.map((tag) => (
                  <option key={tag} value={tag}>
                    {tag}
                  </option>
                ))}
              </select>
            ) : (
              <input
                id="ollama-model-input"
                type="text"
                value={selectedOllamaModel}
                onChange={(e) => setSelectedOllamaModel(e.target.value)}
                placeholder="e.g. gemma3:4b or qwen2.5-math"
                className="w-full bg-[#F8FAFD] dark:bg-[#0E1117] border border-[#E1E5EC] dark:border-[#262C36] rounded-xl px-3 py-2 text-sm font-mono text-[#1F2328] dark:text-[#E6EDF3] focus:outline-none focus:border-[#0B57D0]"
              />
            )}
            {ollamaError && (
              <p className="text-xs text-[#C5221F] dark:text-[#F28B82] leading-relaxed">
                {ollamaError}
              </p>
            )}
          </div>
        )}

        <div className="border-t border-[#E1E5EC] dark:border-[#262C36] pt-4 flex flex-col gap-4">
          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="text-[#444746] dark:text-[#B4BEC8]">Temperature</span>
              <span className="font-mono tabular-nums text-[#5F6368] dark:text-[#9AA0A6]">
                {temperature.toFixed(1)}
              </span>
            </div>
            <input
              type="range"
              min="0.1"
              max="1.2"
              step="0.1"
              value={temperature}
              onChange={(e) => setTemperature(parseFloat(e.target.value))}
              className="w-full accent-[#0B57D0] dark:accent-[#A8C7FA]"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="text-[#444746] dark:text-[#B4BEC8]">Max Output Tokens</span>
              <span className="font-mono tabular-nums text-[#5F6368] dark:text-[#9AA0A6]">
                {maxTokens}
              </span>
            </div>
            <input
              type="range"
              min="64"
              max="1024"
              step="64"
              value={maxTokens}
              onChange={(e) => setMaxTokens(parseInt(e.target.value, 10))}
              className="w-full accent-[#0B57D0] dark:accent-[#A8C7FA]"
            />
          </div>
        </div>
      </aside>

      {/* Right Chat & Vision Workspace */}
      <section className="lg:col-span-8 bg-white dark:bg-[#161B22] border border-[#E1E5EC] dark:border-[#262C36] rounded-3xl flex flex-col min-h-[600px] max-h-[760px] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E1E5EC] dark:border-[#262C36] flex items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-[#1F2328] dark:text-[#E6EDF3]">
              {solverMode === 'gauthmath'
                ? 'Gauthmath AI — Photo & Step-by-Step Solver'
                : 'AI Chat & Ask Image'}
            </h2>
            <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6] font-mono">
              {backendMode === 'browser-local'
                ? activeBrowserModel.hfModelId
                : `Ollama · ${selectedOllamaModel}`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setMessages([]);
              setErrorMessage(null);
            }}
            disabled={messages.length === 0 || isGenerating}
            className="px-3.5 py-1.5 text-xs font-medium text-[#5F6368] dark:text-[#9AA0A6] hover:text-[#1F2328] dark:hover:text-[#E6EDF3] border border-[#E1E5EC] dark:border-[#262C36] rounded-full disabled:opacity-40 flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear Chat
          </button>
        </div>

        {/* Message List */}
        <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-4 bg-[#F8FAFD] dark:bg-[#0E1117]">
          {messages.length === 0 ? (
            <div className="my-auto max-w-lg mx-auto text-center flex flex-col items-center gap-4 py-8">
              <h3 className="text-lg font-semibold text-[#1F2328] dark:text-[#E6EDF3]">
                Snap &amp; Solve Math or Chat Offline
              </h3>
              <p className="text-sm text-[#5F6368] dark:text-[#9AA0A6] leading-relaxed">
                Upload a photo or try a sample equation to see real on-device inference directly in your browser.
              </p>
              <div className="flex flex-wrap justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    const sample = createSampleMathImage();
                    setSelectedBrowserModelId('smolvlm-256m');
                    setBackendMode('browser-local');
                    setSolverMode('gauthmath');
                    handleSend(
                      'Read the equation from this photo and solve it step by step.',
                      sample,
                      'gauthmath'
                    );
                  }}
                  className="px-4 py-2 text-xs font-semibold bg-[#0B57D0] hover:bg-[#0842A0] dark:bg-[#A8C7FA] text-white dark:text-[#062E6F] rounded-full transition-colors whitespace-nowrap"
                >
                  Test Gauthmath Photo Solver
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedBrowserModelId('qwen25-05b');
                    setBackendMode('browser-local');
                    setSolverMode('gauthmath');
                    handleSend(
                      'Solve step by step: 3x + 7 = 22. Find the value of x.',
                      undefined,
                      'gauthmath'
                    );
                  }}
                  className="px-4 py-2 text-xs font-medium bg-white dark:bg-[#161B22] border border-[#E1E5EC] dark:border-[#262C36] text-[#1F2328] dark:text-[#E6EDF3] rounded-full transition-colors whitespace-nowrap"
                >
                  Test Algebra Step-by-Step
                </button>
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col max-w-[85%] ${
                  msg.role === 'user' ? 'self-end items-end' : 'self-start items-start'
                }`}
              >
                <div
                  className={`rounded-2xl px-4 py-3 text-sm leading-relaxed border ${
                    msg.role === 'user'
                      ? 'bg-[#E8F0FE] dark:bg-[#1D2D49] border-[#D2E3FC] dark:border-[#2E4670] text-[#1F2328] dark:text-[#E6EDF3]'
                      : 'bg-white dark:bg-[#161B22] border-[#E1E5EC] dark:border-[#262C36] text-[#1F2328] dark:text-[#E6EDF3]'
                  }`}
                >
                  {msg.attachment && (
                    <div className="mb-2.5">
                      <img
                        src={msg.attachment.dataUrl}
                        alt={msg.attachment.name}
                        className="max-h-48 rounded-xl border border-[#E1E5EC] dark:border-[#262C36] object-contain bg-white"
                      />
                    </div>
                  )}
                  <div className="whitespace-pre-wrap break-words">
                    {msg.content ||
                      (isGenerating && msg.role === 'assistant' ? 'Thinking locally...' : '')}
                  </div>
                </div>
                {msg.role === 'assistant' && msg.durationMs && (
                  <div className="mt-1 text-[11px] font-mono tabular-nums text-[#5F6368] dark:text-[#9AA0A6]">
                    {msg.modelName} · {msg.tokensPerSec} tok/s · {(msg.durationMs / 1000).toFixed(2)}s
                  </div>
                )}
              </div>
            ))
          )}
          <div ref={chatEndRef} />
        </div>

        {/* Download Progress Banner */}
        {loadProgress && (
          <div className="mx-5 my-2 px-4 py-2.5 bg-[#F1F4F9] dark:bg-[#21262D] rounded-2xl">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-[#1F2328] dark:text-[#E6EDF3] truncate max-w-[70%]">
                Caching weights:{' '}
                <span className="font-mono text-[#5F6368] dark:text-[#9AA0A6]">
                  {loadProgress.file}
                </span>
              </span>
              <span className="font-mono tabular-nums text-[#0B57D0] dark:text-[#A8C7FA]">
                {Math.round(loadProgress.progress)}%
              </span>
            </div>
            <div className="w-full h-1.5 bg-[#D2E3FC] dark:bg-[#30363D] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#0B57D0] dark:bg-[#A8C7FA] transition-all duration-150"
                style={{ width: `${Math.min(100, Math.max(4, loadProgress.progress))}%` }}
              />
            </div>
          </div>
        )}

        {errorMessage && (
          <div className="mx-5 my-2 px-4 py-2.5 bg-[#FCE8E6] dark:bg-[#3B1719] border border-[#F28B82] rounded-2xl text-xs text-[#C5221F] dark:text-[#F28B82]">
            Error: {errorMessage}
          </div>
        )}

        {/* Composer */}
        <div className="p-4 border-t border-[#E1E5EC] dark:border-[#262C36] bg-white dark:bg-[#161B22] flex flex-col gap-2.5">
          {solverMode === 'gauthmath' && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <span className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6] mr-1 whitespace-nowrap shrink-0">
                Math Pad:
              </span>
              {MATH_SYMBOLS.map((sym) => (
                <button
                  key={sym}
                  type="button"
                  onClick={() => setPromptInput((prev) => `${prev}${sym}`)}
                  className="px-2.5 py-1 bg-[#F1F4F9] dark:bg-[#21262D] hover:bg-[#E8F0FE] dark:hover:bg-[#1D2D49] rounded-lg text-xs font-mono text-[#1F2328] dark:text-[#E6EDF3] whitespace-nowrap shrink-0"
                >
                  {sym}
                </button>
              ))}
            </div>
          )}

          {attachment && (
            <div className="flex items-center gap-3 bg-[#F1F4F9] dark:bg-[#21262D] rounded-xl p-2 w-fit">
              <img
                src={attachment.dataUrl}
                alt={attachment.name}
                className="w-10 h-10 rounded-lg object-cover"
              />
              <span className="text-xs font-mono text-[#1F2328] dark:text-[#E6EDF3] max-w-[180px] truncate">
                {attachment.name}
              </span>
              <button
                type="button"
                onClick={() => setAttachment(undefined)}
                aria-label="Remove image"
                className="p-1 text-[#5F6368] dark:text-[#9AA0A6] hover:text-[#1F2328] dark:hover:text-[#E6EDF3]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="flex items-center gap-2.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageSelect}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isGenerating}
              title="Attach math or general photo"
              className="h-10 px-3.5 bg-[#F1F4F9] dark:bg-[#21262D] hover:bg-[#E8F0FE] dark:hover:bg-[#1D2D49] rounded-full text-[#1F2328] dark:text-[#E6EDF3] flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 disabled:opacity-40"
            >
              <ImagePlus className="w-4 h-4" />
              {solverMode === 'gauthmath' ? 'Snap Photo' : 'Image'}
            </button>

            <input
              type="text"
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder={
                solverMode === 'gauthmath'
                  ? 'Type math problem or attach homework photo...'
                  : 'Ask anything offline (or attach an image)...'
              }
              className="flex-1 min-w-0 h-10 bg-[#F8FAFD] dark:bg-[#0E1117] border border-[#E1E5EC] dark:border-[#262C36] rounded-full px-4 text-sm text-[#1F2328] dark:text-[#E6EDF3] placeholder:text-[#80868B] focus:outline-none focus:border-[#0B57D0]"
            />

            {isGenerating ? (
              <button
                type="button"
                onClick={handleStop}
                className="h-10 px-4 bg-[#C5221F] hover:bg-[#A50E0E] text-white rounded-full text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                Stop
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleSend()}
                disabled={!promptInput.trim()}
                className="h-10 px-5 bg-[#0B57D0] hover:bg-[#0842A0] dark:bg-[#A8C7FA] disabled:opacity-40 text-white dark:text-[#062E6F] rounded-full text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                {solverMode === 'gauthmath' ? 'Solve' : 'Send'}
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
