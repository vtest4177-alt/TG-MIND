import React from 'react';
import {
  Calculator,
  CheckCircle2,
  ChevronRight,
  Cpu,
  Download,
  ImagePlus,
  MessageSquare,
  Smartphone,
} from 'lucide-react';
import { BROWSER_MODELS, CATALOG_MODELS } from '../data/modelsCatalog';
import { isBrowserModelLoaded } from '../services/localAiEngine';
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
  const loadedBrowserModels = BROWSER_MODELS.filter((m) =>
    isBrowserModelLoaded(m.hfModelId)
  );
  const hasReadyBrowserModel = loadedBrowserModels.length > 0;

  const tiles: GalleryTaskTile[] = [
    {
      id: 'ai-chat',
      title: 'AI Chat',
      subtitle: 'Download model once and chat completely offline in multi-turn conversations.',
      cardClass:
        'bg-[#E8F0FE] dark:bg-[#152238] border-[#D2E3FC] dark:border-[#243B61]',
      iconColorClass: 'text-[#0B57D0] dark:text-[#A8C7FA]',
      icon: MessageSquare,
      onClick: () => onNavigate('studio', 'general'),
    },
    {
      id: 'ask-image',
      title: 'Ask Image',
      subtitle: 'Upload any photo or homework sheet and ask visual questions offline.',
      cardClass:
        'bg-[#F3E8FD] dark:bg-[#231934] border-[#E4CEFA] dark:border-[#3A2857]',
      iconColorClass: 'text-[#681DA8] dark:text-[#D7AEFB]',
      icon: ImagePlus,
      onClick: () => onNavigate('studio', 'vision'),
    },
    {
      id: 'gauthmath',
      title: 'Gauthmath AI Solver',
      subtitle: 'Step-by-step math tutor with Math Pad and Snap & Solve photo questions.',
      cardClass:
        'bg-[#E6F4EA] dark:bg-[#12261B] border-[#CEEAD6] dark:border-[#1E422E]',
      iconColorClass: 'text-[#137333] dark:text-[#81C995]',
      icon: Calculator,
      onClick: () => onNavigate('studio', 'gauthmath'),
    },
    {
      id: 'get-apk',
      title: 'Get Android APK (GitHub)',
      subtitle: 'Download ZIP & follow easy Roman Urdu steps to build your phone .apk.',
      cardClass:
        'bg-[#FEF7E0] dark:bg-[#292212] border-[#FDE293] dark:border-[#473A1B]',
      iconColorClass: 'text-[#B06000] dark:text-[#FDD663]',
      icon: Smartphone,
      onClick: () => onNavigate('get-apk'),
    },
  ];

  return (
    <div className="flex flex-col gap-6 max-w-5xl mx-auto">
      {/* Top Edge Gallery Header + Step 1 Model Status Card */}
      <section className="rounded-3xl bg-[#E8F0FE] dark:bg-[#152238] border border-[#D2E3FC] dark:border-[#243B61] p-6 sm:p-8 flex flex-col gap-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="max-w-2xl flex flex-col gap-2">
            <div className="text-xs font-semibold text-[#0B57D0] dark:text-[#A8C7FA]">
              On-Device Edge Gallery · Gemma 4 E2B · Llama GGUF · Gauthmath AI
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#1F2328] dark:text-[#E6EDF3] tracking-tight">
              {config.appName}
            </h2>
            <p className="text-sm text-[#444746] dark:text-[#B4BEC8] leading-relaxed">
              Pehle model download karein, phir AI Chat, Ask Image aur Gauthmath math solver bina internet ke use karein — ya apni Android APK GitHub par build karein.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('studio', 'general')}
              className="px-5 py-2.5 rounded-full bg-[#0B57D0] hover:bg-[#0842A0] dark:bg-[#A8C7FA] dark:hover:bg-[#8AB4F8] text-white dark:text-[#062E6F] text-sm font-semibold transition-colors whitespace-nowrap"
            >
              {hasReadyBrowserModel ? 'Open Offline AI' : 'Step 1: Download Model'}
            </button>
            <button
              type="button"
              onClick={onDownloadZip}
              className="px-5 py-2.5 rounded-full bg-white dark:bg-[#1E293B] border border-[#C2D7FA] dark:border-[#334155] hover:border-[#0B57D0] text-[#1F2328] dark:text-[#E6EDF3] text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              Download APK (.zip)
            </button>
          </div>
        </div>

        {/* Simple Model Status Bar */}
        <div className="rounded-2xl bg-white/80 dark:bg-[#0E1117]/70 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs">
            {hasReadyBrowserModel ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-[#137333] dark:text-[#81C995] shrink-0" />
                <span className="text-[#1F2328] dark:text-[#E6EDF3] font-medium">
                  Loaded offline: {loadedBrowserModels.map((m) => m.name).join(' · ')}
                </span>
              </>
            ) : (
              <>
                <Cpu className="w-4 h-4 text-[#0B57D0] dark:text-[#A8C7FA] shrink-0" />
                <span className="text-[#444746] dark:text-[#B4BEC8]">
                  No browser model downloaded yet. Tap any task below to download first.
                </span>
              </>
            )}
          </div>
          <span className="text-xs font-mono tabular-nums text-[#5F6368] dark:text-[#9AA0A6]">
            {selectedModels.length} Android models in APK
          </span>
        </div>
      </section>

      {/* Explore Use Cases — Google AI Edge Gallery Style Tonal Cards */}
      <section className="flex flex-col gap-3.5">
        <div className="flex items-center justify-between gap-4">
          <h3 className="text-lg font-semibold text-[#1F2328] dark:text-[#E6EDF3]">
            Explore use cases
          </h3>
          <button
            type="button"
            onClick={() => onNavigate('models')}
            className="text-xs font-semibold text-[#0B57D0] dark:text-[#A8C7FA] hover:underline"
          >
            Manage APK Models ({selectedModels.length})
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                  <p className="text-xs text-[#444746] dark:text-[#B4BEC8] leading-relaxed mt-0.5">
                    {tile.subtitle}
                  </p>
                </div>

                <ChevronRight className={`w-5 h-5 shrink-0 ${tile.iconColorClass}`} />
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
