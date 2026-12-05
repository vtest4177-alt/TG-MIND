import React from 'react';
import {
  BookOpen,
  Calculator,
  ChevronRight,
  Cpu,
  Download,
  FolderGit2,
  ImagePlus,
  MessageSquare,
} from 'lucide-react';
import { CATALOG_MODELS } from '../data/modelsCatalog';
import { AppBuildConfig, WorkspaceView } from '../types/studio';

interface EdgeGalleryHomeViewProps {
  config: AppBuildConfig;
  onNavigate: (view: WorkspaceView, preset?: 'general' | 'vision' | 'gauthmath') => void;
  onDownloadZip: () => void;
}

interface GalleryTaskTile {
  id: string;
  title: string;
  subtitle: string;
  cardClass: string;
  iconColorClass: string;
  icon: React.ComponentType<{ className?: string }>;
  onClick: () => void;
}

export const EdgeGalleryHomeView: React.FC<EdgeGalleryHomeViewProps> = ({
  config,
  onNavigate,
  onDownloadZip,
}) => {
  const selectedModels = CATALOG_MODELS.filter((m) =>
    config.selectedModelIds.includes(m.id)
  );

  const tiles: GalleryTaskTile[] = [
    {
      id: 'ai-chat',
      title: 'AI Chat',
      subtitle: 'Multi-turn offline conversation with Gemma 4 E2B IT and Llama GGUF models.',
      cardClass:
        'bg-[#E8F0FE] dark:bg-[#152238] border-[#D2E3FC] dark:border-[#243B61]',
      iconColorClass: 'text-[#0B57D0] dark:text-[#A8C7FA]',
      icon: MessageSquare,
      onClick: () => onNavigate('studio', 'general'),
    },
    {
      id: 'ask-image',
      title: 'Ask Image',
      subtitle: 'Upload or snap any photo to analyze documents, objects, and scenes offline.',
      cardClass:
        'bg-[#F3E8FD] dark:bg-[#231934] border-[#E4CEFA] dark:border-[#3A2857]',
      iconColorClass: 'text-[#681DA8] dark:text-[#D7AEFB]',
      icon: ImagePlus,
      onClick: () => onNavigate('studio', 'vision'),
    },
    {
      id: 'gauthmath',
      title: 'Gauthmath AI Solver',
      subtitle: 'Step-by-step math & homework solver with Snap & Solve and Math Pad.',
      cardClass:
        'bg-[#E6F4EA] dark:bg-[#12261B] border-[#CEEAD6] dark:border-[#1E422E]',
      iconColorClass: 'text-[#137333] dark:text-[#81C995]',
      icon: Calculator,
      onClick: () => onNavigate('studio', 'gauthmath'),
    },
    {
      id: 'models',
      title: 'Model Manager',
      subtitle: 'Choose Gemma 4 E2B IT, Qwen 2.5 Math, Llama 3.2, and Qwen VL for your APK.',
      cardClass:
        'bg-[#FEF7E0] dark:bg-[#292212] border-[#FDE293] dark:border-[#473A1B]',
      iconColorClass: 'text-[#B06000] dark:text-[#FDD663]',
      icon: Cpu,
      onClick: () => onNavigate('models'),
    },
    {
      id: 'apk-builder',
      title: 'GitHub APK Builder',
      subtitle: 'Inspect Kotlin, LiteRT-LM, llama.cpp & GitHub Actions code and export ZIP.',
      cardClass:
        'bg-[#E4F7FB] dark:bg-[#13252C] border-[#CBEFF7] dark:border-[#21424E]',
      iconColorClass: 'text-[#00677F] dark:text-[#78D9EC]',
      icon: FolderGit2,
      onClick: () => onNavigate('builder'),
    },
    {
      id: 'urdu-guide',
      title: 'Roman Urdu APK Guide',
      subtitle: 'Aasaan 5-step guide to compile your TG MIND AI .apk directly on GitHub.',
      cardClass:
        'bg-[#FCE8E6] dark:bg-[#2C1618] border-[#FAD2CF] dark:border-[#4D2528]',
      iconColorClass: 'text-[#C5221F] dark:text-[#F28B82]',
      icon: BookOpen,
      onClick: () => onNavigate('guide'),
    },
  ];

  return (
    <div className="flex flex-col gap-8">
      {/* Edge Gallery Featured Hero Banner */}
      <section className="rounded-3xl bg-[#E8F0FE] dark:bg-[#152238] border border-[#D2E3FC] dark:border-[#243B61] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="max-w-2xl flex flex-col gap-2.5">
          <div className="text-xs font-medium text-[#0B57D0] dark:text-[#A8C7FA]">
            On-Device Edge Gallery · LiteRT-LM + llama.cpp
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-[#1F2328] dark:text-[#E6EDF3] tracking-tight">
            {config.appName}
          </h2>
          <p className="text-sm sm:text-base text-[#444746] dark:text-[#B4BEC8] leading-relaxed">
            Run Google Gemma 4 E2B IT, Llama 3.2 GGUF, and Gauthmath-style step-by-step math solving completely offline on Android — or test live right here in your browser.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('studio', 'gauthmath')}
            className="px-5 py-2.5 rounded-full bg-[#0B57D0] hover:bg-[#0842A0] dark:bg-[#A8C7FA] dark:hover:bg-[#8AB4F8] text-white dark:text-[#062E6F] text-sm font-semibold transition-colors whitespace-nowrap"
          >
            Try Live Gallery
          </button>
          <button
            type="button"
            onClick={onDownloadZip}
            className="px-5 py-2.5 rounded-full bg-white dark:bg-[#1E293B] border border-[#C2D7FA] dark:border-[#334155] hover:border-[#0B57D0] text-[#1F2328] dark:text-[#E6EDF3] text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Download APK Repo (.zip)
          </button>
        </div>
      </section>

      {/* Explore Use Cases — Google AI Edge Gallery Tonal Task Grid */}
      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <h3 className="text-lg font-semibold text-[#1F2328] dark:text-[#E6EDF3]">
            Explore use cases
          </h3>
          <span className="text-xs font-mono tabular-nums text-[#5F6368] dark:text-[#9AA0A6]">
            6 offline modules ready
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {tiles.map((tile) => {
            const Icon = tile.icon;
            return (
              <button
                key={tile.id}
                type="button"
                onClick={tile.onClick}
                className={`text-left rounded-3xl border p-5 flex items-center gap-4 transition-transform duration-150 hover:-translate-y-0.5 ${tile.cardClass}`}
              >
                <div className="w-12 h-12 rounded-2xl bg-white/85 dark:bg-[#0E1117]/75 flex items-center justify-center shrink-0">
                  <Icon className={`w-6 h-6 ${tile.iconColorClass}`} />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="text-base font-semibold text-[#1F2328] dark:text-[#E6EDF3]">
                    {tile.title}
                  </div>
                  <p className="text-xs text-[#444746] dark:text-[#B4BEC8] leading-relaxed mt-0.5 line-clamp-2">
                    {tile.subtitle}
                  </p>
                </div>

                <ChevronRight className={`w-5 h-5 shrink-0 ${tile.iconColorClass}`} />
              </button>
            );
          })}
        </div>
      </section>

      {/* Bundled APK Model Strip */}
      <section className="rounded-3xl bg-white dark:bg-[#161B22] border border-[#E1E5EC] dark:border-[#262C36] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1 min-w-0">
          <div className="text-sm font-semibold text-[#1F2328] dark:text-[#E6EDF3]">
            Bundled Models in Your {config.appName} APK ({selectedModels.length})
          </div>
          <div className="text-xs font-mono text-[#5F6368] dark:text-[#9AA0A6] truncate">
            {selectedModels.length > 0
              ? selectedModels.map((m) => m.name).join(' · ')
              : 'No models selected yet'}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('models')}
          className="px-4 py-2 rounded-full bg-[#F1F4F9] dark:bg-[#21262D] hover:bg-[#E2E8F0] dark:hover:bg-[#30363D] text-xs font-semibold text-[#1F2328] dark:text-[#E6EDF3] whitespace-nowrap shrink-0 self-start sm:self-center"
        >
          Manage Models
        </button>
      </section>
    </div>
  );
};
