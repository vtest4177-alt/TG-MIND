import React, { useEffect, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Code2, Copy, Download } from 'lucide-react';
import { AppBuildConfig } from '../types/studio';
import { ApkBuilderView } from './ApkBuilderView';

interface GetApkViewProps {
  config: AppBuildConfig;
  onChangeConfig: (next: AppBuildConfig) => void;
  onDownloadZip: () => void;
  onExportSuccess: (filename: string) => void;
}

interface GuideStep {
  id: string;
  number: string;
  title: string;
  subtitle: string;
  instructions: string[];
  command?: string;
}

const GUIDE_STEPS: GuideStep[] = [
  {
    id: 'step-1',
    number: '01',
    title: 'Project ZIP Download Aur Extract Karein',
    subtitle: 'Bina Android Studio ke ready Android project',
    instructions: [
      'Upar "Download TG MIND AI APK (.zip)" button par click karein.',
      'ZIP file ko extract (unzip) karein — iske andar saari Kotlin files aur GitHub Actions workflow (.github/workflows/build-apk.yml) pehle se maujood hai.',
    ],
  },
  {
    id: 'step-2',
    number: '02',
    title: 'GitHub Par Upload Karein (Sync / Push)',
    subtitle: 'Purane repo ko update karein ya naya repo banayein',
    instructions: [
      'GitHub.com par apna repository kholein -> "uploading an existing file" par click karein -> unzip kiye hue folder ki SAARI files (including .github folder) drag-and-drop karke "Commit changes" dabayein.',
      'Agar aap Git CLI use karte hain to yeh commands chalayein:',
    ],
    command:
      'git add .\ngit commit -m "Update TG MIND AI Edge Gallery APK"\ngit push -u origin main',
  },
  {
    id: 'step-3',
    number: '03',
    title: 'GitHub Actions Mein APK Compile Dekhein',
    subtitle: '4 se 6 minute mein automatic .apk build hoga',
    instructions: [
      'GitHub repository ke upar "Actions" tab par click karein.',
      'Wahan "Build Offline AI Android APK" automatically chal raha hoga — green checkmark aane tak intezar karein.',
    ],
  },
  {
    id: 'step-4',
    number: '04',
    title: 'Phone Mein APK Install Karein',
    subtitle: 'Releases ya Artifacts se seedha download karein',
    instructions: [
      'Repository ke "Releases" section (ya Actions run ke neeche "Artifacts") se tg-mind-ai-offline-ai.apk download karke phone mein install karein.',
    ],
  },
  {
    id: 'step-5',
    number: '05',
    title: 'Pehle Model Download Karein, Phir Offline Chalayein',
    subtitle: 'Same Google AI Edge Gallery workflow',
    instructions: [
      'Phone app khol kar pehle "Model Manager" se Qwen 2.5 Math, Qwen 2.5 VL (photo), Llama 3.2, ya Gemma 4 E2B IT download karein.',
      'Gemma 4 ke liye HuggingFace.co par free Read Token zaroori hai; Qwen aur Llama bina token ke seedha download hote hain.',
      'Model load hone ke baad Wi-Fi band kar dein — ab AI Chat, Ask Image aur Gauthmath AI Solver 100% offline kaam karega!',
    ],
  },
];

const STORAGE_KEY = 'tgmind_urdu_guide_progress_v2';

export const GetApkView: React.FC<GetApkViewProps> = ({
  config,
  onChangeConfig,
  onDownloadZip,
  onExportSuccess,
}) => {
  const [showAdvanced, setShowAdvanced] = useState<boolean>(false);
  const [copiedStepId, setCopiedStepId] = useState<string | null>(null);
  const [completedIds, setCompletedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(completedIds));
    } catch {
      // Ignore storage quota issues
    }
  }, [completedIds]);

  const toggleStep = (id: string) => {
    setCompletedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCopyCommand = async (id: string, cmd: string) => {
    await navigator.clipboard.writeText(cmd);
    setCopiedStepId(id);
    setTimeout(() => setCopiedStepId(null), 1800);
  };

  return (
    <div className="max-w-5xl mx-auto flex flex-col gap-6">
      {/* Primary One-Click Download Card */}
      <section className="rounded-3xl bg-[#E8F0FE] dark:bg-[#152238] border border-[#D2E3FC] dark:border-[#243B61] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="max-w-2xl">
          <div className="text-xs font-semibold text-[#0B57D0] dark:text-[#A8C7FA]">
            GitHub Cloud APK Builder · {config.appName}
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#1F2328] dark:text-[#E6EDF3] mt-1">
            Apni TG MIND AI Android APK GitHub Par Banayein
          </h2>
          <p className="text-sm text-[#444746] dark:text-[#B4BEC8] mt-1.5 leading-relaxed">
            ZIP download karein aur GitHub par push/upload karein — GitHub Actions khud aapka native Android APK (Gemma 4 + Llama GGUF + Gauthmath AI) compile kar dega.
          </p>
        </div>

        <button
          type="button"
          onClick={onDownloadZip}
          className="px-6 py-3 rounded-full bg-[#0B57D0] hover:bg-[#0842A0] dark:bg-[#A8C7FA] dark:hover:bg-[#8AB4F8] text-white dark:text-[#062E6F] text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
        >
          <Download className="w-4 h-4" />
          Download TG MIND AI APK (.zip)
        </button>
      </section>

      {/* Simple Roman Urdu Checklist */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-[#1F2328] dark:text-[#E6EDF3]">
            Step-by-Step Guide (Roman Urdu)
          </h3>
          <span className="text-xs font-mono tabular-nums text-[#5F6368] dark:text-[#9AA0A6]">
            {completedIds.length} / {GUIDE_STEPS.length} done
          </span>
        </div>

        <div className="flex flex-col gap-3">
          {GUIDE_STEPS.map((step) => {
            const done = completedIds.includes(step.id);
            return (
              <article
                key={step.id}
                className={`bg-white dark:bg-[#161B22] border rounded-3xl p-5 transition-colors ${
                  done
                    ? 'border-[#137333]/60 dark:border-[#81C995]/60'
                    : 'border-[#E1E5EC] dark:border-[#262C36]'
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="text-xs font-mono tabular-nums text-[#0B57D0] dark:text-[#A8C7FA] font-semibold">
                      Step {step.number}
                    </div>
                    <h4 className="text-base font-semibold text-[#1F2328] dark:text-[#E6EDF3] mt-0.5">
                      {step.title}
                    </h4>
                    <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6] mt-0.5">
                      {step.subtitle}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleStep(step.id)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                      done
                        ? 'bg-[#137333] dark:bg-[#81C995] text-white dark:text-[#04210F]'
                        : 'bg-[#F1F4F9] dark:bg-[#21262D] text-[#1F2328] dark:text-[#E6EDF3]'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                    {done ? 'Done' : 'Mark Done'}
                  </button>
                </div>

                <ul className="mt-3 flex flex-col gap-2 text-sm text-[#444746] dark:text-[#B4BEC8] leading-relaxed list-disc pl-5">
                  {step.instructions.map((line, idx) => (
                    <li key={idx}>{line}</li>
                  ))}
                </ul>

                {step.command && (
                  <div className="mt-3 bg-[#0E1117] rounded-2xl p-4 relative">
                    <button
                      type="button"
                      onClick={() => handleCopyCommand(step.id, step.command!)}
                      className="absolute top-3 right-3 px-2.5 py-1 bg-[#161B22] border border-[#30363D] rounded-lg text-[11px] text-[#E6EDF3] flex items-center gap-1"
                    >
                      {copiedStepId === step.id ? (
                        <>
                          <Check className="w-3 h-3 text-[#81C995]" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          Copy
                        </>
                      )}
                    </button>
                    <pre className="text-xs font-mono text-[#E6EDF3] overflow-x-auto pr-16">
                      {step.command}
                    </pre>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* Collapsible Advanced Android Code & Settings Inspector */}
      <section className="flex flex-col gap-4">
        <button
          type="button"
          onClick={() => setShowAdvanced((prev) => !prev)}
          className="w-full bg-white dark:bg-[#161B22] border border-[#E1E5EC] dark:border-[#262C36] hover:border-[#0B57D0] rounded-3xl px-5 py-4 flex items-center justify-between gap-3 text-left transition-colors"
        >
          <div className="flex items-center gap-3">
            <Code2 className="w-5 h-5 text-[#0B57D0] dark:text-[#A8C7FA] shrink-0" />
            <div>
              <div className="text-sm font-semibold text-[#1F2328] dark:text-[#E6EDF3]">
                Customize App Name &amp; View Android Source Code
              </div>
              <div className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                Optional developer settings: package ID, LiteRT-LM / llama.cpp flags, and Kotlin file inspector.
              </div>
            </div>
          </div>
          {showAdvanced ? (
            <ChevronUp className="w-5 h-5 text-[#5F6368] shrink-0" />
          ) : (
            <ChevronDown className="w-5 h-5 text-[#5F6368] shrink-0" />
          )}
        </button>

        {showAdvanced && (
          <ApkBuilderView
            config={config}
            onChangeConfig={onChangeConfig}
            onExportSuccess={onExportSuccess}
          />
        )}
      </section>
    </div>
  );
};
