import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calculator,
  CheckCircle2,
  Download,
  ImagePlus,
  Send,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { BROWSER_MODELS } from '../data/modelsCatalog';
import {
  downloadAndLoadBrowserModel,
  fetchOllamaModels,
  isBrowserModelLoaded,
  ModelLoadProgress,
  runBrowserLocalInference,
  runOllamaInference,
} from '../services/localAiEngine';
import { ChatAttachment, ChatMessage, InferenceBackendMode } from '../types/studio';

interface LiveStudioViewProps {
  initialPreset?: 'general' | 'vision' | 'gauthmath';
  onBackHome: () => void;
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

function pickInitialBrowserModel(preset: 'general' | 'vision' | 'gauthmath') {
  if (preset === 'vision') return BROWSER_MODELS[0];
  const preferred = BROWSER_MODELS[1];
  if (isBrowserModelLoaded(preferred.hfModelId)) return preferred;
  const anyLoaded = BROWSER_MODELS.find((m) => isBrowserModelLoaded(m.hfModelId));
  return anyLoaded ?? preferred;
}

export const LiveStudioView: React.FC<LiveStudioViewProps> = ({
  initialPreset = 'general',
  onBackHome,
}) => {
  const [backendMode, setBackendMode] = useState<InferenceBackendMode>('browser-local');
  const [solverMode, setSolverMode] = useState<'general' | 'gauthmath'>(
    initialPreset === 'gauthmath' ? 'gauthmath' : 'general'
  );
  const [selectedBrowserModelId, setSelectedBrowserModelId] = useState<string>(
    () => pickInitialBrowserModel(initialPreset).id
  );

  const activeBrowserModel =
    BROWSER_MODELS.find((m) => m.id === selectedBrowserModelId) ?? BROWSER_MODELS[0];

  const [modelReady, setModelReady] = useState<boolean>(() =>
    isBrowserModelLoaded(activeBrowserModel.hfModelId)
  );
  const [loadedHardware, setLoadedHardware] = useState<string>('Browser Cache');
  const [isDownloadingModel, setIsDownloadingModel] = useState<boolean>(false);
  const [loadProgress, setLoadProgress] = useState<ModelLoadProgress | null>(null);

  const [ollamaUrl, setOllamaUrl] = useState<string>('http://localhost:11434');
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const [selectedOllamaModel, setSelectedOllamaModel] = useState<string>('gemma3:4b');
  const [ollamaConnected, setOllamaConnected] = useState<boolean>(false);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [promptInput, setPromptInput] = useState<string>('');
  const [attachment, setAttachment] = useState<ChatAttachment | undefined>(undefined);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSolverMode(initialPreset === 'gauthmath' ? 'gauthmath' : 'general');
    const nextModel = pickInitialBrowserModel(initialPreset);
    setSelectedBrowserModelId(nextModel.id);
    setModelReady(isBrowserModelLoaded(nextModel.hfModelId));
  }, [initialPreset]);

  useEffect(() => {
    setModelReady(isBrowserModelLoaded(activeBrowserModel.hfModelId));
    setErrorMessage(null);
  }, [activeBrowserModel.hfModelId]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isGenerating]);

  const handleDownloadAndLoad = async () => {
    if (isDownloadingModel) return;
    setErrorMessage(null);
    setIsDownloadingModel(true);
    setLoadProgress({ file: activeBrowserModel.hfModelId, progress: 2, status: 'starting' });

    try {
      const res = await downloadAndLoadBrowserModel({
        hfModelId: activeBrowserModel.hfModelId,
        task: activeBrowserModel.task,
        onProgress: (p) => setLoadProgress(p),
      });
      setLoadedHardware(res.hardware);
      setModelReady(true);
      setLoadProgress(null);
    } catch (err) {
      setLoadProgress(null);
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Model download failed. Check internet connection and try again.'
      );
    } finally {
      setIsDownloadingModel(false);
    }
  };

  const handleConnectOllama = async () => {
    setErrorMessage(null);
    try {
      const list = await fetchOllamaModels(ollamaUrl);
      setOllamaModels(list);
      if (list.length > 0) {
        setSelectedOllamaModel(list[0]);
      }
      setOllamaConnected(true);
    } catch (err) {
      setOllamaConnected(false);
      setErrorMessage(
        err instanceof Error
          ? `Could not connect to Ollama at ${ollamaUrl} (${err.message}).`
          : 'Could not connect to Ollama.'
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
    overrideAttachment?: ChatAttachment
  ) => {
    const text = (overridePrompt ?? promptInput).trim();
    const img = overrideAttachment ?? attachment;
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
    const activeLabel =
      backendMode === 'browser-local' ? activeBrowserModel.name : selectedOllamaModel;
    const systemInstruction =
      solverMode === 'gauthmath' ? GAUTHMATH_SYSTEM_PROMPT : undefined;

    setMessages((prev) => [
      ...prev,
      userMsg,
      {
        id: assistantId,
        role: 'assistant',
        content: '',
        modelName:
          solverMode === 'gauthmath' ? `${activeLabel} · Gauthmath` : activeLabel,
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
              temperature: 0.3,
              maxTokens: 256,
              signal: controller.signal,
              onToken: (partial) => {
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
              temperature: 0.3,
              maxTokens: 320,
              signal: controller.signal,
              onToken: (partial) => {
                setMessages((prev) =>
                  prev.map((m) => (m.id === assistantId ? { ...m, content: partial } : m))
                );
              },
            });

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
      if (err instanceof DOMException && err.name === 'AbortError') {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId && !m.content
              ? { ...m, content: 'Stopped.' }
              : m
          )
        );
      } else {
        const msg = err instanceof Error ? err.message : 'Inference failed.';
        setErrorMessage(msg);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, content: `Error: ${msg}` } : m
          )
        );
      }
    } finally {
      setIsGenerating(false);
      abortRef.current = null;
    }
  };

  const canChat =
    backendMode === 'browser-local' ? modelReady : ollamaConnected;

  return (
    <div className="max-w-4xl mx-auto flex flex-col gap-4">
      {/* Clean Top Action Bar */}
      <div className="bg-white dark:bg-[#161B22] border border-[#E1E5EC] dark:border-[#262C36] rounded-3xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackHome}
            className="p-2 -ml-1 rounded-full hover:bg-[#F1F4F9] dark:hover:bg-[#21262D] text-[#444746] dark:text-[#B4BEC8]"
            aria-label="Back to Gallery"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h2 className="text-sm font-semibold text-[#1F2328] dark:text-[#E6EDF3]">
              {solverMode === 'gauthmath'
                ? 'Gauthmath AI Solver'
                : initialPreset === 'vision'
                  ? 'Ask Image (Vision)'
                  : 'AI Chat'}
            </h2>
            <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
              {canChat
                ? `Loaded offline (${backendMode === 'browser-local' ? `${activeBrowserModel.name} · ${loadedHardware}` : selectedOllamaModel})`
                : 'Step 1: Download & load a model first'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {backendMode === 'ollama-local' && ollamaConnected && ollamaModels.length > 0 && (
            <select
              value={selectedOllamaModel}
              onChange={(e) => setSelectedOllamaModel(e.target.value)}
              aria-label="Select Ollama model"
              className="h-8 bg-[#F1F4F9] dark:bg-[#0E1117] border border-[#E1E5EC] dark:border-[#262C36] rounded-full px-3 text-xs font-mono text-[#1F2328] dark:text-[#E6EDF3]"
            >
              {ollamaModels.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          )}
          <div className="flex items-center gap-1 p-1 bg-[#F1F4F9] dark:bg-[#0E1117] rounded-full">
            <button
              type="button"
              onClick={() => setSolverMode('general')}
              className={`px-3 py-1 text-xs font-medium rounded-full whitespace-nowrap ${
                solverMode === 'general'
                  ? 'bg-white dark:bg-[#21262D] text-[#1F2328] dark:text-[#E6EDF3] font-semibold shadow-xs'
                  : 'text-[#5F6368] dark:text-[#9AA0A6]'
              }`}
            >
              Chat
            </button>
            <button
              type="button"
              onClick={() => setSolverMode('gauthmath')}
              className={`px-3 py-1 text-xs font-medium rounded-full whitespace-nowrap flex items-center gap-1 ${
                solverMode === 'gauthmath'
                  ? 'bg-[#137333] dark:bg-[#81C995] text-white dark:text-[#04210F] font-semibold'
                  : 'text-[#5F6368] dark:text-[#9AA0A6]'
              }`}
            >
              <Calculator className="w-3 h-3" />
              Gauthmath
            </button>
          </div>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => setMessages([])}
              disabled={isGenerating}
              className="p-2 rounded-full text-[#5F6368] dark:text-[#9AA0A6] hover:bg-[#F1F4F9] dark:hover:bg-[#21262D]"
              title="Clear chat"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Main Container: Either Model-First Download Gate OR Active Chat */}
      {!canChat ? (
        <section className="bg-white dark:bg-[#161B22] border border-[#E1E5EC] dark:border-[#262C36] rounded-3xl p-6 sm:p-8 flex flex-col gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-xs font-semibold text-[#0B57D0] dark:text-[#A8C7FA]">
                Step 1 of 2 · Download Model First
              </div>
              <h3 className="text-xl font-bold text-[#1F2328] dark:text-[#E6EDF3] mt-1">
                Download &amp; Load an Offline Model
              </h3>
              <p className="text-sm text-[#5F6368] dark:text-[#9AA0A6] mt-1">
                Pehle model download karein — uske baad chat, photo scan aur Gauthmath math solver bina internet ke smoothly chalega.
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#F1F4F9] dark:bg-[#0E1117] rounded-full self-start shrink-0">
              <button
                type="button"
                onClick={() => setBackendMode('browser-local')}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-full whitespace-nowrap ${
                  backendMode === 'browser-local'
                    ? 'bg-[#0B57D0] dark:bg-[#A8C7FA] text-white dark:text-[#062E6F] font-semibold'
                    : 'text-[#5F6368] dark:text-[#9AA0A6]'
                }`}
              >
                Browser Model
              </button>
              <button
                type="button"
                onClick={() => setBackendMode('ollama-local')}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-full whitespace-nowrap ${
                  backendMode === 'ollama-local'
                    ? 'bg-[#0B57D0] dark:bg-[#A8C7FA] text-white dark:text-[#062E6F] font-semibold'
                    : 'text-[#5F6368] dark:text-[#9AA0A6]'
                }`}
              >
                Ollama (PC)
              </button>
            </div>
          </div>

          {backendMode === 'browser-local' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {BROWSER_MODELS.map((model) => {
                const selected = model.id === selectedBrowserModelId;
                const alreadyLoaded = isBrowserModelLoaded(model.hfModelId);
                return (
                  <div
                    key={model.id}
                    onClick={() => {
                      if (!isDownloadingModel) setSelectedBrowserModelId(model.id);
                    }}
                    className={`cursor-pointer rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-colors ${
                      selected
                        ? 'bg-[#E8F0FE]/60 dark:bg-[#152238] border-[#0B57D0] dark:border-[#A8C7FA]'
                        : 'bg-[#F8FAFD] dark:bg-[#0E1117] border-[#E1E5EC] dark:border-[#262C36]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[#1F2328] dark:text-[#E6EDF3]">
                          {model.name}
                        </span>
                        {alreadyLoaded && (
                          <span className="text-xs font-semibold text-[#137333] dark:text-[#81C995] flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Ready
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-mono tabular-nums text-[#5F6368] dark:text-[#9AA0A6] mt-1">
                        ~{model.approxSizeMb} MB · {model.supportsVision ? 'Photo + Text' : 'Fast Text'}
                      </div>
                      <p className="text-xs text-[#444746] dark:text-[#B4BEC8] mt-2 leading-relaxed">
                        {model.summary}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="bg-[#F8FAFD] dark:bg-[#0E1117] border border-[#E1E5EC] dark:border-[#262C36] rounded-2xl p-5 flex flex-col sm:flex-row gap-3">
              <input
                type="url"
                value={ollamaUrl}
                onChange={(e) => setOllamaUrl(e.target.value)}
                placeholder="http://localhost:11434"
                className="flex-1 h-10 bg-white dark:bg-[#161B22] border border-[#E1E5EC] dark:border-[#262C36] rounded-full px-4 text-sm font-mono text-[#1F2328] dark:text-[#E6EDF3]"
              />
              <button
                type="button"
                onClick={handleConnectOllama}
                className="px-5 h-10 bg-[#0B57D0] dark:bg-[#A8C7FA] text-white dark:text-[#062E6F] rounded-full text-xs font-semibold whitespace-nowrap"
              >
                Connect Ollama
              </button>
            </div>
          )}

          {loadProgress && (
            <div className="bg-[#F1F4F9] dark:bg-[#0E1117] rounded-2xl p-4">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="text-[#1F2328] dark:text-[#E6EDF3] truncate max-w-[75%]">
                  Downloading: <span className="font-mono">{loadProgress.file}</span>
                </span>
                <span className="font-mono tabular-nums text-[#0B57D0] dark:text-[#A8C7FA] font-semibold">
                  {Math.round(loadProgress.progress)}%
                </span>
              </div>
              <div className="w-full h-2 bg-[#D2E3FC] dark:bg-[#262C36] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#0B57D0] dark:bg-[#A8C7FA] transition-all duration-150"
                  style={{ width: `${Math.min(100, Math.max(4, loadProgress.progress))}%` }}
                />
              </div>
            </div>
          )}

          {errorMessage && (
            <div className="px-4 py-3 bg-[#FCE8E6] dark:bg-[#3B1719] rounded-2xl text-xs text-[#C5221F] dark:text-[#F28B82]">
              {errorMessage}
            </div>
          )}

          {backendMode === 'browser-local' && (
            <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#E1E5EC] dark:border-[#262C36]">
              <span className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                Downloads once into browser cache (~{activeBrowserModel.approxSizeMb} MB).
              </span>
              <button
                type="button"
                onClick={handleDownloadAndLoad}
                disabled={isDownloadingModel}
                className="px-6 py-2.5 bg-[#0B57D0] hover:bg-[#0842A0] dark:bg-[#A8C7FA] text-white dark:text-[#062E6F] rounded-full text-sm font-semibold flex items-center gap-2 disabled:opacity-60 whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                {isDownloadingModel
                  ? 'Downloading Model...'
                  : `Download & Load ${activeBrowserModel.name}`}
              </button>
            </div>
          )}
        </section>
      ) : (
        <section className="bg-white dark:bg-[#161B22] border border-[#E1E5EC] dark:border-[#262C36] rounded-3xl flex flex-col min-h-[540px] max-h-[700px] overflow-hidden">
          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-4 bg-[#F8FAFD] dark:bg-[#0E1117]">
            {messages.length === 0 ? (
              <div className="my-auto max-w-md mx-auto text-center flex flex-col items-center gap-4 py-8">
                <div className="text-xs font-semibold text-[#137333] dark:text-[#81C995]">
                  Model Ready Offline
                </div>
                <h3 className="text-lg font-semibold text-[#1F2328] dark:text-[#E6EDF3]">
                  {solverMode === 'gauthmath'
                    ? 'Ask Any Math Question or Upload Photo'
                    : 'Start Your Offline Conversation'}
                </h3>
                <div className="flex flex-wrap justify-center gap-2">
                  {activeBrowserModel.supportsVision && (
                    <button
                      type="button"
                      onClick={() => {
                        const sample = createSampleMathImage();
                        setSolverMode('gauthmath');
                        handleSend(
                          'Read the equation from this photo and solve it step by step.',
                          sample
                        );
                      }}
                      className="px-4 py-2 text-xs font-semibold bg-[#0B57D0] dark:bg-[#A8C7FA] text-white dark:text-[#062E6F] rounded-full"
                    >
                      Try Sample Math Photo
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      handleSend(
                        solverMode === 'gauthmath'
                          ? 'Solve step by step: 3x + 7 = 22'
                          : 'Give 3 quick study tips for students.'
                      )
                    }
                    className="px-4 py-2 text-xs font-medium bg-white dark:bg-[#161B22] border border-[#E1E5EC] dark:border-[#262C36] text-[#1F2328] dark:text-[#E6EDF3] rounded-full"
                  >
                    {solverMode === 'gauthmath'
                      ? 'Solve 3x + 7 = 22'
                      : 'Ask Sample Question'}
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
                        (isGenerating && msg.role === 'assistant'
                          ? 'Thinking locally...'
                          : '')}
                    </div>
                  </div>
                  {msg.role === 'assistant' && msg.durationMs && (
                    <div className="mt-1 text-[11px] font-mono tabular-nums text-[#5F6368] dark:text-[#9AA0A6]">
                      {msg.tokensPerSec} tok/s · {(msg.durationMs / 1000).toFixed(2)}s
                    </div>
                  )}
                </div>
              ))
            )}
            <div ref={chatEndRef} />
          </div>

          {errorMessage && (
            <div className="mx-5 my-2 px-4 py-2.5 bg-[#FCE8E6] dark:bg-[#3B1719] rounded-2xl text-xs text-[#C5221F] dark:text-[#F28B82]">
              {errorMessage}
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
                  className="p-1 text-[#5F6368] dark:text-[#9AA0A6]"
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
              {(activeBrowserModel.supportsVision || backendMode === 'ollama-local') && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isGenerating}
                  className="h-10 px-3.5 bg-[#F1F4F9] dark:bg-[#21262D] hover:bg-[#E8F0FE] rounded-full text-[#1F2328] dark:text-[#E6EDF3] flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0"
                >
                  <ImagePlus className="w-4 h-4" />
                  Photo
                </button>
              )}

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
                    ? 'Type equation or attach math photo...'
                    : 'Ask anything offline...'
                }
                className="flex-1 min-w-0 h-10 bg-[#F8FAFD] dark:bg-[#0E1117] border border-[#E1E5EC] dark:border-[#262C36] rounded-full px-4 text-sm text-[#1F2328] dark:text-[#E6EDF3] placeholder:text-[#80868B] focus:outline-none focus:border-[#0B57D0]"
              />

              {isGenerating ? (
                <button
                  type="button"
                  onClick={() => abortRef.current?.abort()}
                  className="h-10 px-4 bg-[#C5221F] text-white rounded-full text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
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
      )}
    </div>
  );
};
