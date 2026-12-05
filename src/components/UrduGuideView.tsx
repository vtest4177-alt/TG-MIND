import React, { useEffect, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';

interface UrduGuideViewProps {
  onDownloadZip: () => void;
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
    subtitle: 'Bina Android Studio ya heavy PC setup ke shuru karein',
    instructions: [
      'Upar right corner mein "Download APK (.zip)" button par click karein.',
      'Apne computer ya phone mein ZIP file ko extract (unzip) karein. Is folder ke andar saara Android Kotlin code aur GitHub Actions workflow (.github/workflows/build-apk.yml) pehle se maujood hai.',
    ],
  },
  {
    id: 'step-2',
    number: '02',
    title: 'GitHub Par Naya Repository Banayein Aur Files Upload Karein',
    subtitle: 'Aap bina coding/terminal ke seedha browser se upload kar sakte hain',
    instructions: [
      'GitHub.com par login karein aur "+" -> "New repository" par click karein (naam rakhein maslan: tg-mind-ai).',
      'Browser Upload (Sabse Aasaan): "uploading an existing file" par click karein aur unzip kiye hue folder ki SAARI files (including .github folder) drag-and-drop karke "Commit changes" dabaa dein.',
      'Agar aap Git CLI use karte hain to neeche diye gaye commands chalayein:',
    ],
    command:
      'git init\ngit add .\ngit commit -m "Initial TG MIND AI offline APK setup"\ngit branch -M main\ngit remote add origin https://github.com/YOUR_USERNAME/tg-mind-ai.git\ngit push -u origin main',
  },
  {
    id: 'step-3',
    number: '03',
    title: 'GitHub Actions Mein Automatic APK Build Dekhein',
    subtitle: 'GitHub khud cloud mein JDK 21, Android SDK, LiteRT-LM aur llama.cpp compile karega',
    instructions: [
      'Apne GitHub repository ke upar "Actions" tab par click karein.',
      'Wahan "Build Offline AI Android APK" naam ka workflow automatically chal raha hoga (agar na chal raha ho to "Run workflow" dabayein).',
      'Takreeban 4 se 6 minute intezar karein jab tak green checkmark aa jaye.',
    ],
  },
  {
    id: 'step-4',
    number: '04',
    title: 'Compiled .APK File Phone Mein Download & Install Karein',
    subtitle: 'GitHub Releases ya Artifacts se direct APK haasil karein',
    instructions: [
      'Build complete hone ke baad repository ke right side par "Releases" section kholein (ya Actions run ke neeche "Artifacts" mein dekhein).',
      'Wahan se apni "tg-mind-ai-offline-ai.apk" file phone mein download karein.',
      'Phone mein APK open karein, "Install from unknown sources" allow karein aur TG MIND AI install kar lein.',
    ],
  },
  {
    id: 'step-5',
    number: '05',
    title: 'Gemma, Llama & Gauthmath AI Offline Chalayein',
    subtitle: 'Internet band (Airplane Mode) karke math solver, image aur text chat istemal karein',
    instructions: [
      'App khol kar "Model Manager" card par tap karein.',
      'Gauthmath-style step-by-step math solving ke liye "Qwen 2.5 Math 1.5B" ya photo math ke liye "Qwen 2.5 VL 3B" seedha Download karein (kisi token ki zaroorat nahi).',
      'Agar aap "Gemma 4 E2B IT" use karna chahte hain to HuggingFace.co par free account bana kar Gemma license accept karein, Settings -> Access Tokens se ek Read Token copy karein aur app ke token box mein paste karke download karein.',
      'Model load hone ke baad Wi-Fi / Mobile Data band kar dein — ab Home screen se "AI Chat", "Ask Image", ya "Gauthmath AI Solver" khol kar 100% offline AI chalayein!',
    ],
  },
];

const STORAGE_KEY = 'pocketedge_urdu_guide_progress_v1';

export const UrduGuideView: React.FC<UrduGuideViewProps> = ({ onDownloadZip }) => {
  const [completedIds, setCompletedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [copiedStepId, setCopiedStepId] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(completedIds));
    } catch {
      // Ignore storage error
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
    <div className="max-w-4xl flex flex-col gap-6">
      <div className="bg-[#E8F0FE] dark:bg-[#152238] border border-[#D2E3FC] dark:border-[#243B61] rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-[#1F2328] dark:text-[#E6EDF3]">
            GitHub Par Apna TG MIND AI Offline APK Banane Ka Tarika
          </h2>
          <p className="text-sm text-[#444746] dark:text-[#B4BEC8] mt-1">
            Aasaan Roman Urdu guide — kisi technical jankari ya Android Studio ki zaroorat nahi.
          </p>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          <div className="text-xs font-mono tabular-nums text-[#1F2328] dark:text-[#E6EDF3]">
            Progress: {completedIds.length} / {GUIDE_STEPS.length}
          </div>
          <button
            type="button"
            onClick={onDownloadZip}
            className="px-4 py-2 bg-[#0B57D0] hover:bg-[#0842A0] dark:bg-[#A8C7FA] text-white dark:text-[#062E6F] font-semibold text-xs rounded-full flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Download ZIP
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        {GUIDE_STEPS.map((step) => {
          const done = completedIds.includes(step.id);
          return (
            <article
              key={step.id}
              className={`bg-white dark:bg-[#161B22] border rounded-3xl p-6 transition-colors ${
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
                  <h3 className="text-base font-semibold text-[#1F2328] dark:text-[#E6EDF3] mt-1">
                    {step.title}
                  </h3>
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
                  {done ? 'Completed' : 'Mark Done'}
                </button>
              </div>

              <ul className="mt-4 flex flex-col gap-2.5 text-sm text-[#444746] dark:text-[#B4BEC8] leading-relaxed list-disc pl-5">
                {step.instructions.map((line, idx) => (
                  <li key={idx}>{line}</li>
                ))}
              </ul>

              {step.command && (
                <div className="mt-4 bg-[#0E1117] rounded-2xl p-4 relative">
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
    </div>
  );
};
