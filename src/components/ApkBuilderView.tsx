import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2 } from 'lucide-react';
import { AppBuildConfig } from '../types/studio';
import { exportAndroidRepoZip, generateAndroidRepoFiles } from '../utils/androidRepoGenerator';

interface ApkBuilderViewProps {
  config: AppBuildConfig;
  onChangeConfig: (next: AppBuildConfig) => void;
  onExportSuccess: (filename: string) => void;
}

const PACKAGE_REGEX = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/;

export const ApkBuilderView: React.FC<ApkBuilderViewProps> = ({
  config,
  onChangeConfig,
  onExportSuccess,
}) => {
  const generatedFiles = useMemo(() => generateAndroidRepoFiles(config), [config]);
  const [selectedPath, setSelectedPath] = useState<string>('.github/workflows/build-apk.yml');
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  const activeFile =
    generatedFiles.find((f) => f.path === selectedPath) ?? generatedFiles[0];

  const isPackageValid = PACKAGE_REGEX.test(config.packageId.trim());
  const isFormValid =
    config.appName.trim().length >= 2 &&
    isPackageValid &&
    (config.enableLiteRT || config.enableLlamaCpp);

  const handleCopyFile = async () => {
    if (!activeFile) return;
    await navigator.clipboard.writeText(activeFile.content);
    setCopiedPath(activeFile.path);
    setTimeout(() => setCopiedPath(null), 1800);
  };

  const handleDownloadZip = async () => {
    if (!isFormValid || isExporting) return;
    setIsExporting(true);
    try {
      const filename = await exportAndroidRepoZip(config);
      onExportSuccess(filename);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* Left Configuration Form */}
      <section className="lg:col-span-4 bg-white dark:bg-[#161B22] border border-[#E1E5EC] dark:border-[#262C36] rounded-3xl p-5 flex flex-col gap-5">
        <div>
          <h2 className="text-base font-semibold text-[#1F2328] dark:text-[#E6EDF3]">
            Android APK Configuration
          </h2>
          <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6] mt-1">
            Customize your Google AI Edge Gallery Jetpack Compose app. GitHub Actions compiles the `.apk` with JDK 21 automatically.
          </p>
        </div>

        <div className="flex flex-col gap-4">
          <div>
            <label
              className="block text-xs font-medium text-[#444746] dark:text-[#B4BEC8] mb-1.5"
              htmlFor="apk-app-name"
            >
              Android App Name
            </label>
            <input
              id="apk-app-name"
              type="text"
              value={config.appName}
              onChange={(e) => onChangeConfig({ ...config, appName: e.target.value })}
              className="w-full h-10 bg-[#F8FAFD] dark:bg-[#0E1117] border border-[#E1E5EC] dark:border-[#262C36] rounded-xl px-3 text-sm text-[#1F2328] dark:text-[#E6EDF3] focus:outline-none focus:border-[#0B57D0]"
            />
          </div>

          <div>
            <label
              className="block text-xs font-medium text-[#444746] dark:text-[#B4BEC8] mb-1.5"
              htmlFor="apk-package-id"
            >
              Android Package ID
            </label>
            <input
              id="apk-package-id"
              type="text"
              value={config.packageId}
              onChange={(e) => onChangeConfig({ ...config, packageId: e.target.value })}
              className={`w-full h-10 bg-[#F8FAFD] dark:bg-[#0E1117] border rounded-xl px-3 text-sm font-mono text-[#1F2328] dark:text-[#E6EDF3] focus:outline-none ${
                isPackageValid
                  ? 'border-[#E1E5EC] dark:border-[#262C36] focus:border-[#0B57D0]'
                  : 'border-[#C5221F]'
              }`}
            />
            {!isPackageValid && (
              <p className="text-xs text-[#C5221F] dark:text-[#F28B82] mt-1">
                Error: Use lowercase reverse-domain format like com.tgmind.offlineai
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                className="block text-xs font-medium text-[#444746] dark:text-[#B4BEC8] mb-1.5"
                htmlFor="apk-min-sdk"
              >
                Min Android SDK
              </label>
              <select
                id="apk-min-sdk"
                value={config.minSdk}
                onChange={(e) =>
                  onChangeConfig({ ...config, minSdk: parseInt(e.target.value, 10) })
                }
                className="w-full h-10 bg-[#F8FAFD] dark:bg-[#0E1117] border border-[#E1E5EC] dark:border-[#262C36] rounded-xl px-3 text-xs font-mono text-[#1F2328] dark:text-[#E6EDF3] focus:outline-none focus:border-[#0B57D0]"
              >
                <option value={26}>API 26 (Android 8.0)</option>
                <option value={28}>API 28 (Android 9.0)</option>
                <option value={30}>API 30 (Android 11)</option>
              </select>
            </div>
            <div>
              <label
                className="block text-xs font-medium text-[#444746] dark:text-[#B4BEC8] mb-1.5"
                htmlFor="apk-version"
              >
                Version Name
              </label>
              <input
                id="apk-version"
                type="text"
                value={config.versionName}
                onChange={(e) => onChangeConfig({ ...config, versionName: e.target.value })}
                className="w-full h-10 bg-[#F8FAFD] dark:bg-[#0E1117] border border-[#E1E5EC] dark:border-[#262C36] rounded-xl px-3 text-xs font-mono text-[#1F2328] dark:text-[#E6EDF3] focus:outline-none focus:border-[#0B57D0]"
              />
            </div>
          </div>
        </div>

        <div className="border-t border-[#E1E5EC] dark:border-[#262C36] pt-4 flex flex-col gap-3">
          <div className="text-xs font-medium text-[#444746] dark:text-[#B4BEC8]">
            Native Engines &amp; Capabilities
          </div>

          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={config.enableLiteRT}
              onChange={(e) => onChangeConfig({ ...config, enableLiteRT: e.target.checked })}
              className="mt-0.5 accent-[#0B57D0]"
            />
            <span className="text-xs text-[#444746] dark:text-[#B4BEC8] leading-relaxed">
              <strong className="text-[#1F2328] dark:text-[#E6EDF3] block">
                Google LiteRT-LM (0.18.0)
              </strong>
              Runs <span className="font-mono">gemma-4-E2B-it</span> (.litertlm) offline via Engine/Conversation API.
            </span>
          </label>

          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={config.enableLlamaCpp}
              onChange={(e) => onChangeConfig({ ...config, enableLlamaCpp: e.target.checked })}
              className="mt-0.5 accent-[#0B57D0]"
            />
            <span className="text-xs text-[#444746] dark:text-[#B4BEC8] leading-relaxed">
              <strong className="text-[#1F2328] dark:text-[#E6EDF3] block">
                llama.cpp JNI (ARM64 CMake)
              </strong>
              Runs Llama, Qwen Math, and Ollama GGUF files natively.
            </span>
          </label>

          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={config.enableVisionCamera}
              onChange={(e) =>
                onChangeConfig({ ...config, enableVisionCamera: e.target.checked })
              }
              className="mt-0.5 accent-[#0B57D0]"
            />
            <span className="text-xs text-[#444746] dark:text-[#B4BEC8] leading-relaxed">
              <strong className="text-[#1F2328] dark:text-[#E6EDF3] block">
                Ask Image &amp; Camera Picker
              </strong>
              Lets users attach photos for visual Q&amp;A inside Android chat.
            </span>
          </label>

          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={config.enableGauthMathMode}
              onChange={(e) =>
                onChangeConfig({ ...config, enableGauthMathMode: e.target.checked })
              }
              className="mt-0.5 accent-[#0B57D0]"
            />
            <span className="text-xs text-[#444746] dark:text-[#B4BEC8] leading-relaxed">
              <strong className="text-[#1F2328] dark:text-[#E6EDF3] block">
                Gauthmath AI Solver Mode
              </strong>
              Adds step-by-step math tutor card, Math Pad, and Snap &amp; Solve prompt in Android UI.
            </span>
          </label>

          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={config.enableHfTokenInput}
              onChange={(e) =>
                onChangeConfig({ ...config, enableHfTokenInput: e.target.checked })
              }
              className="mt-0.5 accent-[#0B57D0]"
            />
            <span className="text-xs text-[#444746] dark:text-[#B4BEC8] leading-relaxed">
              <strong className="text-[#1F2328] dark:text-[#E6EDF3] block">
                Hugging Face Token Field
              </strong>
              Allows downloading gated Gemma 4 models inside the app.
            </span>
          </label>

          {!config.enableLiteRT && !config.enableLlamaCpp && (
            <p className="text-xs text-[#C5221F] dark:text-[#F28B82]">
              Error: Enable at least one inference engine (LiteRT-LM or llama.cpp).
            </p>
          )}
        </div>

        <div className="mt-auto pt-4 border-t border-[#E1E5EC] dark:border-[#262C36] flex flex-col gap-3">
          <div className="text-xs font-mono tabular-nums text-[#5F6368] dark:text-[#9AA0A6]">
            Bundled Models: {config.selectedModelIds.length} · Generated Files: {generatedFiles.length}
          </div>
          <button
            type="button"
            disabled={!isFormValid || isExporting}
            onClick={handleDownloadZip}
            className="w-full h-10 px-4 bg-[#0B57D0] hover:bg-[#0842A0] dark:bg-[#A8C7FA] disabled:opacity-40 text-white dark:text-[#062E6F] font-semibold text-xs rounded-full flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            {isExporting ? 'Packaging ZIP...' : 'Download GitHub APK Repo (.zip)'}
          </button>
        </div>
      </section>

      {/* Right Source Code & File Explorer */}
      <section className="lg:col-span-8 bg-white dark:bg-[#161B22] border border-[#E1E5EC] dark:border-[#262C36] rounded-3xl flex flex-col overflow-hidden min-h-[600px] max-h-[760px]">
        <div className="px-5 py-3.5 border-b border-[#E1E5EC] dark:border-[#262C36] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 min-w-0">
            <FileCode2 className="w-4 h-4 text-[#0B57D0] dark:text-[#A8C7FA] shrink-0" />
            <span className="text-xs font-mono text-[#1F2328] dark:text-[#E6EDF3] truncate">
              {activeFile?.path}
            </span>
          </div>

          <button
            type="button"
            onClick={handleCopyFile}
            className="px-3.5 py-1.5 bg-[#F1F4F9] dark:bg-[#21262D] hover:bg-[#E8F0FE] dark:hover:bg-[#1D2D49] rounded-full text-xs font-semibold text-[#1F2328] dark:text-[#E6EDF3] flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            {copiedPath === activeFile?.path ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#137333] dark:text-[#81C995]" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copy File
              </>
            )}
          </button>
        </div>

        <div className="flex-1 grid grid-cols-1 md:grid-cols-12 min-h-0">
          {/* File list */}
          <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-[#E1E5EC] dark:border-[#262C36] bg-[#F8FAFD] dark:bg-[#0E1117] overflow-y-auto p-2.5 flex flex-col gap-0.5 max-h-52 md:max-h-none">
            {generatedFiles.map((file) => {
              const active = file.path === activeFile?.path;
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => setSelectedPath(file.path)}
                  className={`text-left px-3 py-2 rounded-xl text-xs font-mono truncate transition-colors ${
                    active
                      ? 'bg-[#E8F0FE] dark:bg-[#1D2D49] text-[#0B57D0] dark:text-[#A8C7FA] font-semibold'
                      : 'text-[#5F6368] dark:text-[#9AA0A6] hover:text-[#1F2328] dark:hover:text-[#E6EDF3] hover:bg-white dark:hover:bg-[#161B22]'
                  }`}
                  title={file.path}
                >
                  {file.path}
                </button>
              );
            })}
          </div>

          {/* Code Viewer */}
          <div className="md:col-span-8 bg-[#0E1117] overflow-auto p-4">
            <pre className="text-xs font-mono text-[#E6EDF3] leading-relaxed whitespace-pre">
              {activeFile?.content}
            </pre>
          </div>
        </div>
      </section>
    </div>
  );
};
