import React, { useMemo, useState } from 'react';
import { CheckCircle2, Download, ExternalLink, Search } from 'lucide-react';
import { BROWSER_MODELS, CATALOG_MODELS, GITHUB_REFERENCE_REPOS } from '../data/modelsCatalog';
import {
  downloadAndLoadBrowserModel,
  isBrowserModelLoaded,
  ModelLoadProgress,
} from '../services/localAiEngine';

interface ModelHubViewProps {
  onOpenStudio: (preset: 'general' | 'vision' | 'gauthmath') => void;
}

type FilterTab = 'all' | 'litert' | 'gguf' | 'vision' | 'math';

export const ModelHubView: React.FC<ModelHubViewProps> = ({ onOpenStudio }) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeFilter, setActiveFilter] = useState<FilterTab>('all');
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [progressInfo, setProgressInfo] = useState<ModelLoadProgress | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [readyVersion, setReadyVersion] = useState<number>(0);

  const filteredModels = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return CATALOG_MODELS.filter((model) => {
      if (activeFilter === 'litert' && model.engine !== 'litert') return false;
      if (activeFilter === 'gguf' && model.engine !== 'gguf') return false;
      if (activeFilter === 'vision' && !model.supportsVision) return false;
      if (activeFilter === 'math' && !model.supportsMathSolver) return false;
      if (!q) return true;
      return (
        model.name.toLowerCase().includes(q) ||
        model.repoId.toLowerCase().includes(q) ||
        model.summary.toLowerCase().includes(q) ||
        model.family.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, activeFilter]);

  const handleBrowserDownload = async (modelId: string) => {
    const target = BROWSER_MODELS.find((m) => m.id === modelId);
    if (!target || downloadingId) return;

    setErrorText(null);
    setDownloadingId(modelId);
    setProgressInfo({ file: target.hfModelId, progress: 2, status: 'starting' });

    try {
      await downloadAndLoadBrowserModel({
        hfModelId: target.hfModelId,
        task: target.task,
        onProgress: (p) => setProgressInfo(p),
      });
      setReadyVersion((v) => v + 1);
      setProgressInfo(null);
    } catch (err) {
      setProgressInfo(null);
      setErrorText(
        err instanceof Error ? err.message : 'Model download failed. Please retry.'
      );
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="max-w-5xl mx-auto flex flex-col gap-8" data-ready={readyVersion}>
      {/* Browser Offline Models Section — Download & Use Immediately */}
      <section className="flex flex-col gap-3.5">
        <div>
          <h2 className="text-xl font-semibold text-[#1F2328] dark:text-[#E6EDF3]">
            Downloadable Browser Models
          </h2>
          <p className="text-sm text-[#5F6368] dark:text-[#9AA0A6] mt-1">
            Download once into your browser cache, then use AI Chat, Ask Image, and Gauthmath AI offline.
          </p>
        </div>

        {progressInfo && (
          <div className="bg-white dark:bg-[#161B22] border border-[#E1E5EC] dark:border-[#262C36] rounded-2xl p-4">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="text-[#1F2328] dark:text-[#E6EDF3] truncate max-w-[75%]">
                Downloading: <span className="font-mono">{progressInfo.file}</span>
              </span>
              <span className="font-mono tabular-nums text-[#0B57D0] dark:text-[#A8C7FA] font-semibold">
                {Math.round(progressInfo.progress)}%
              </span>
            </div>
            <div className="w-full h-2 bg-[#D2E3FC] dark:bg-[#262C36] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#0B57D0] dark:bg-[#A8C7FA] transition-all duration-150"
                style={{ width: `${Math.min(100, Math.max(4, progressInfo.progress))}%` }}
              />
            </div>
          </div>
        )}

        {errorText && (
          <div className="px-4 py-3 bg-[#FCE8E6] dark:bg-[#3B1719] rounded-2xl text-xs text-[#C5221F] dark:text-[#F28B82]">
            {errorText}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {BROWSER_MODELS.map((model) => {
            const loaded = isBrowserModelLoaded(model.hfModelId);
            const busy = downloadingId === model.id;
            return (
              <article
                key={model.id}
                className="bg-white dark:bg-[#161B22] border border-[#E1E5EC] dark:border-[#262C36] rounded-3xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-semibold text-[#1F2328] dark:text-[#E6EDF3]">
                      {model.name}
                    </h3>
                    {loaded && (
                      <span className="text-xs font-semibold text-[#137333] dark:text-[#81C995] flex items-center gap-1 whitespace-nowrap shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Ready
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-mono tabular-nums text-[#5F6368] dark:text-[#9AA0A6]">
                    ~{model.approxSizeMb} MB · {model.supportsVision ? 'Photo + Text' : 'Text & Math'}
                  </div>
                  <p className="text-sm text-[#444746] dark:text-[#B4BEC8] leading-relaxed mt-1">
                    {model.summary}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#E1E5EC] dark:border-[#262C36] flex items-center justify-end gap-2">
                  {loaded ? (
                    <button
                      type="button"
                      onClick={() => onOpenStudio(model.supportsVision ? 'vision' : 'gauthmath')}
                      className="px-4 py-2 bg-[#137333] hover:bg-[#0F5C28] dark:bg-[#81C995] text-white dark:text-[#04210F] rounded-full text-xs font-semibold whitespace-nowrap"
                    >
                      Use Offline Now
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={Boolean(downloadingId)}
                      onClick={() => handleBrowserDownload(model.id)}
                      className="px-4 py-2 bg-[#0B57D0] hover:bg-[#0842A0] dark:bg-[#A8C7FA] disabled:opacity-50 text-white dark:text-[#062E6F] rounded-full text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      {busy ? 'Downloading...' : `Download (~${model.approxSizeMb} MB)`}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Android Edge Models Catalog (Gemma 4 + Llama + Qwen Math) */}
      <section className="flex flex-col gap-4 pt-4 border-t border-[#E1E5EC] dark:border-[#262C36]">
        <div>
          <h2 className="text-xl font-semibold text-[#1F2328] dark:text-[#E6EDF3]">
            Android Mobile Model Catalog (LiteRT-LM &amp; GGUF)
          </h2>
          <p className="text-sm text-[#5F6368] dark:text-[#9AA0A6] mt-1">
            Official Gemma 4 E2B IT, Qwen 2.5 Math, and Llama 3.2 weights built into TG MIND AI&apos;s Android app.
          </p>
        </div>

        {/* Search & Filter */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#80868B] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Gemma 4 E2B, Qwen Math, Llama 3.2..."
              className="w-full h-10 bg-white dark:bg-[#161B22] border border-[#E1E5EC] dark:border-[#262C36] rounded-full pl-10 pr-4 text-sm text-[#1F2328] dark:text-[#E6EDF3] placeholder:text-[#80868B] focus:outline-none focus:border-[#0B57D0]"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#F1F4F9] dark:bg-[#161B22] border border-[#E1E5EC] dark:border-[#262C36] rounded-full overflow-x-auto">
            {(
              [
                ['all', 'All Models'],
                ['litert', 'Gemma LiteRT'],
                ['gguf', 'Llama / GGUF'],
                ['vision', 'Photo + Text'],
                ['math', 'Gauthmath'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveFilter(id)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-full transition-colors whitespace-nowrap shrink-0 ${
                  activeFilter === id
                    ? 'bg-[#0B57D0] dark:bg-[#A8C7FA] text-white dark:text-[#062E6F] font-semibold'
                    : 'text-[#5F6368] dark:text-[#9AA0A6] hover:text-[#1F2328] dark:hover:text-[#E6EDF3]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredModels.map((model) => (
            <article
              key={model.id}
              className="bg-white dark:bg-[#161B22] border border-[#E1E5EC] dark:border-[#262C36] rounded-3xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="flex flex-col gap-2">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-base font-semibold text-[#1F2328] dark:text-[#E6EDF3]">
                    {model.name}
                  </h3>
                  {model.recommended && (
                    <span className="text-[11px] font-semibold text-[#137333] dark:text-[#81C995] whitespace-nowrap shrink-0">
                      Recommended
                    </span>
                  )}
                </div>

                <div className="text-xs font-mono tabular-nums text-[#5F6368] dark:text-[#9AA0A6]">
                  {model.formatLabel} · {model.sizeGb.toFixed(2)} GB · {model.minRamGb} GB RAM ·{' '}
                  {model.supportsVision ? 'Photo + Text' : 'Text'}
                  {model.supportsMathSolver ? ' · Math Solver' : ''} ·{' '}
                  {model.requiresHfToken ? 'HF Token' : 'No Token Needed'}
                </div>

                <p className="text-sm text-[#444746] dark:text-[#B4BEC8] leading-relaxed">
                  {model.summary}
                </p>
              </div>

              <div className="pt-3 border-t border-[#E1E5EC] dark:border-[#262C36] flex items-center justify-between gap-3">
                <a
                  href={`https://huggingface.co/${model.repoId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-mono text-[#5F6368] dark:text-[#9AA0A6] hover:text-[#0B57D0] dark:hover:text-[#A8C7FA] flex items-center gap-1 truncate"
                >
                  <span className="truncate">{model.repoId}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>

                <a
                  href={model.downloadUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#F1F4F9] dark:bg-[#21262D] text-[#1F2328] dark:text-[#E6EDF3] hover:bg-[#E8F0FE] dark:hover:bg-[#1D2D49] flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Weights
                </a>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Open-Source Engines */}
      <section className="pt-4 border-t border-[#E1E5EC] dark:border-[#262C36] flex flex-col gap-3">
        <h3 className="text-base font-semibold text-[#1F2328] dark:text-[#E6EDF3]">
          Open-Source Edge AI Runtimes
        </h3>
        <div className="bg-white dark:bg-[#161B22] border border-[#E1E5EC] dark:border-[#262C36] rounded-3xl divide-y divide-[#E1E5EC] dark:divide-[#262C36] overflow-hidden">
          {GITHUB_REFERENCE_REPOS.map((repo) => (
            <div
              key={repo.id}
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex flex-col gap-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-[#1F2328] dark:text-[#E6EDF3]">
                    {repo.name}
                  </span>
                  <span className="text-xs font-mono text-[#5F6368] dark:text-[#9AA0A6]">
                    · {repo.ownerRepo} · {repo.license}
                  </span>
                </div>
                <p className="text-xs text-[#444746] dark:text-[#B4BEC8]">{repo.summary}</p>
              </div>

              <a
                href={repo.url}
                target="_blank"
                rel="noreferrer"
                className="px-4 py-1.5 bg-[#F1F4F9] dark:bg-[#21262D] hover:bg-[#E8F0FE] dark:hover:bg-[#1D2D49] rounded-full text-xs font-semibold text-[#0B57D0] dark:text-[#A8C7FA] flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-center"
              >
                Source
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
