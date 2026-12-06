import React, { useEffect, useState } from 'react';
import {
  Cpu,
  Home,
  Menu,
  MessageSquare,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import { EdgeGalleryHomeView } from './components/EdgeGalleryHomeView';
import { LiveStudioView } from './components/LiveStudioView';
import { ModelHubView } from './components/ModelHubView';
import { WorkspaceView } from './types/studio';

const THEME_STORAGE_KEY = 'tgmind_theme_v1';

const NAV_ITEMS: Array<{
  id: WorkspaceView;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'gallery', label: 'Gallery', icon: Home },
  { id: 'studio', label: 'Offline AI', icon: MessageSquare },
  { id: 'models', label: 'Models', icon: Cpu },
];

export default function App() {
  const [activeView, setActiveView] = useState<WorkspaceView>('gallery');
  const [studioPreset, setStudioPreset] = useState<'general' | 'vision' | 'gauthmath'>(
    'general'
  );
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage error
    }
  }, [isDark]);

  const handleGalleryNavigate = (
    view: WorkspaceView,
    preset?: 'general' | 'vision' | 'gauthmath'
  ) => {
    if (preset) {
      setStudioPreset(preset);
    }
    setActiveView(view);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFD] dark:bg-[#0E1117] text-[#1F2328] dark:text-[#E6EDF3] flex flex-col">
      {/* Slide-out Edge Gallery Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-40"
          onClick={() => setDrawerOpen(false)}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 bg-white dark:bg-[#161B22] border-r border-[#E1E5EC] dark:border-[#262C36] flex flex-col transition-transform duration-200 ${
          drawerOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 border-b border-[#E1E5EC] dark:border-[#262C36] flex items-center justify-between">
          <span className="text-base font-bold text-[#1F2328] dark:text-[#E6EDF3]">
            TG MIND AI
          </span>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close drawer"
            className="p-2 text-[#5F6368] dark:text-[#9AA0A6] hover:text-[#1F2328] dark:hover:text-[#E6EDF3]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 p-3 flex flex-col gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveView(item.id);
                  setDrawerOpen(false);
                }}
                className={`w-full px-4 py-3 rounded-full text-sm font-medium flex items-center gap-3 transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[#E8F0FE] dark:bg-[#1D2D49] text-[#0B57D0] dark:text-[#A8C7FA] font-semibold'
                    : 'text-[#444746] dark:text-[#B4BEC8] hover:bg-[#F1F4F9] dark:hover:bg-[#21262D]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E1E5EC] dark:border-[#262C36] flex items-center justify-between">
          <span className="text-xs font-medium text-[#5F6368] dark:text-[#9AA0A6]">
            Appearance
          </span>
          <button
            type="button"
            onClick={() => setIsDark((prev) => !prev)}
            className="px-3 py-1.5 rounded-full bg-[#F1F4F9] dark:bg-[#21262D] text-xs font-medium text-[#1F2328] dark:text-[#E6EDF3] flex items-center gap-1.5"
          >
            {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            {isDark ? 'Light' : 'Dark'}
          </button>
        </div>
      </aside>

      {/* Google AI Edge Gallery Top Bar */}
      <header className="h-16 px-4 sm:px-6 border-b border-[#E1E5EC] dark:border-[#262C36] bg-white/90 dark:bg-[#161B22]/90 backdrop-blur flex items-center justify-between gap-6 sticky top-0 z-30">
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open navigation menu"
            className="p-2 -ml-2 rounded-full hover:bg-[#F1F4F9] dark:hover:bg-[#21262D] text-[#444746] dark:text-[#B4BEC8]"
          >
            <Menu className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setActiveView('gallery')}
            className="text-lg font-bold tracking-tight text-[#1F2328] dark:text-[#E6EDF3] whitespace-nowrap shrink-0"
          >
            TG MIND AI
          </button>
        </div>

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  isActive
                    ? 'border-[#0B57D0] dark:border-[#A8C7FA] text-[#0B57D0] dark:text-[#A8C7FA] font-semibold'
                    : 'border-transparent text-[#5F6368] dark:text-[#9AA0A6] hover:text-[#1F2328] dark:hover:text-[#E6EDF3]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsDark((prev) => !prev)}
            aria-label="Toggle dark mode"
            className="px-3 py-1.5 rounded-full bg-[#F1F4F9] dark:bg-[#21262D] hover:bg-[#E8F0FE] dark:hover:bg-[#1D2D49] text-xs font-medium text-[#1F2328] dark:text-[#E6EDF3] flex items-center gap-1.5 whitespace-nowrap"
          >
            {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            <span>{isDark ? 'Light' : 'Dark'}</span>
          </button>
        </div>
      </header>

      {/* Main Content Viewport */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1280px] w-full mx-auto">
        {activeView === 'gallery' && (
          <EdgeGalleryHomeView onNavigate={handleGalleryNavigate} />
        )}

        {activeView === 'studio' && (
          <LiveStudioView
            initialPreset={studioPreset}
            onBackHome={() => setActiveView('gallery')}
          />
        )}

        {activeView === 'models' && (
          <ModelHubView
            onOpenStudio={(preset) => {
              setStudioPreset(preset);
              setActiveView('studio');
            }}
          />
        )}
      </main>
    </div>
  );
}
