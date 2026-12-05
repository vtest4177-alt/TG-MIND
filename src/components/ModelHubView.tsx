import React, { useMemo, useState } from 'react';
import { Check, ExternalLink, Plus, Search } from 'lucide-react';
import { CATALOG_MODELS, GITHUB_REFERENCE_REPOS } from '../data/modelsCatalog';

interface ModelHubViewProps {
  selectedModelIds: string[];
  onToggleModel: (modelId: string) => void;
  onGoToBuilder: () => void;
}

type FilterTab = 'all' | 'litert' | 'gguf' | 'vision' | 'math';

export const ModelHubView: React.FC<ModelHubViewProps> = ({
  selectedModelIds,
  onToggleModel,
  onGoToBuilder,
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeFilter, setActiveFilter] = useState<FilterTab>('all');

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

  return (
    <div className="flex flex-col gap-8">
      {/* Header & Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-[#1F2328] dark:text-[#E6EDF3]">
            Model Gallery &amp; Open-Source Repositories
          </h2>
          <p className="text-sm text-[#5F6368] dark:text-[#9AA0A6] mt-1">
            Select which Gemma, Llama, and Gauthmath-style math models are bundled in TG MIND AI&apos;s built-in downloader.
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToBuilder}
          className="px-4 py-2 bg-white dark:bg-[#161B22] border border-[#E1E5EC] dark:border-[#262C36] hover:border-[#0B57D0] text-xs font-semibold text-[#1F2328] dark:text-[#E6EDF3] rounded-full whitespace-nowrap shrink-0 self-start md:self-auto"
        >
          Configure APK ({selectedModelIds.length} Selected)
        </button>
      </div>

      {/* Search & Segmented Filter Controls */}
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
              ['vision', 'Vision'],
              ['math', 'Gauthmath Solver'],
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

      {/* Models Grid */}
      {filteredModels.length === 0 ? (
        <div className="bg-white dark:bg-[#161B22] border border-[#E1E5EC] dark:border-[#262C36] rounded-3xl p-10 text-center">
          <p className="text-sm text-[#1F2328] dark:text-[#E6EDF3] font-medium">
            No matching offline models found.
          </p>
          <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6] mt-1">
            Try clearing your search query or switching to All Models.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredModels.map((model) => {
            const isSelected = selectedModelIds.includes(model.id);
            return (
              <article
                key={model.id}
                className={`bg-white dark:bg-[#161B22] border rounded-3xl p-5 flex flex-col justify-between gap-4 transition-colors ${
                  isSelected
                    ? 'border-[#0B57D0] dark:border-[#A8C7FA]'
                    : 'border-[#E1E5EC] dark:border-[#262C36]'
                }`}
              >
                <div className="flex flex-col gap-2.5">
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

                  {/* Zero-pill metadata line */}
                  <div className="text-xs font-mono tabular-nums text-[#5F6368] dark:text-[#9AA0A6]">
                    {model.formatLabel} · {model.sizeGb.toFixed(2)} GB · {model.minRamGb} GB RAM ·{' '}
                    {model.supportsVision ? 'Vision + Text' : 'Text'}
                    {model.supportsMathSolver ? ' · Math Solver' : ''}
                  </div>

                  <p className="text-sm text-[#444746] dark:text-[#B4BEC8] leading-relaxed">
                    {model.summary}
                  </p>

                  {model.requiresHfToken && (
                    <p className="text-xs text-[#B06000] dark:text-[#FDD663]">
                      Requires free Hugging Face Read Token for gated Gemma download.
                    </p>
                  )}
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

                  <button
                    type="button"
                    onClick={() => onToggleModel(model.id)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                      isSelected
                        ? 'bg-[#0B57D0] dark:bg-[#A8C7FA] text-white dark:text-[#062E6F]'
                        : 'bg-[#F1F4F9] dark:bg-[#21262D] text-[#1F2328] dark:text-[#E6EDF3] hover:bg-[#E8F0FE] dark:hover:bg-[#1D2D49]'
                    }`}
                  >
                    {isSelected ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        In APK
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" />
                        Add to APK
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Open-Source GitHub Reference Repos */}
      <section className="pt-4 border-t border-[#E1E5EC] dark:border-[#262C36] flex flex-col gap-4">
        <div>
          <h3 className="text-base font-semibold text-[#1F2328] dark:text-[#E6EDF3]">
            Open-Source GitHub Repositories Used &amp; Referenced
          </h3>
          <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6] mt-1">
            Official Android edge AI projects and inference runtimes powering your generated APK.
          </p>
        </div>

        <div className="bg-white dark:bg-[#161B22] border border-[#E1E5EC] dark:border-[#262C36] rounded-3xl divide-y divide-[#E1E5EC] dark:divide-[#262C36] overflow-hidden">
          {GITHUB_REFERENCE_REPOS.map((repo) => (
            <div
              key={repo.id}
              className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F8FAFD] dark:hover:bg-[#1C222B] transition-colors"
            >
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-[#1F2328] dark:text-[#E6EDF3]">
                    {repo.name}
                  </span>
                  <span className="text-xs font-mono text-[#5F6368] dark:text-[#9AA0A6]">
                    · {repo.ownerRepo} · {repo.license}
                  </span>
                </div>
                <p className="text-xs text-[#444746] dark:text-[#B4BEC8]">{repo.summary}</p>
                <div className="text-xs font-mono text-[#5F6368] dark:text-[#9AA0A6]">
                  {repo.focus}
                </div>
              </div>

              <a
                href={repo.url}
                target="_blank"
                rel="noreferrer"
                className="px-4 py-1.5 bg-[#F1F4F9] dark:bg-[#21262D] hover:bg-[#E8F0FE] dark:hover:bg-[#1D2D49] rounded-full text-xs font-semibold text-[#0B57D0] dark:text-[#A8C7FA] flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-center"
              >
                View Repo
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
