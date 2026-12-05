import { BrowserModelOption, CatalogModel, GitHubReferenceRepo } from '../types/studio';

export const CATALOG_MODELS: CatalogModel[] = [
  {
    id: 'gemma-4-e2b-it',
    name: 'Gemma 4 E2B IT',
    family: 'Gemma',
    engine: 'litert',
    formatLabel: 'LiteRT-LM (.litertlm)',
    repoId: 'litert-community/gemma-4-E2B-it-litert-lm',
    downloadUrl:
      'https://huggingface.co/litert-community/gemma-4-E2B-it-litert-lm/resolve/main/gemma-4-E2B-it.litertlm',
    filename: 'gemma-4-E2B-it.litertlm',
    sizeGb: 2.58,
    minRamGb: 8,
    supportsVision: true,
    supportsMathSolver: true,
    requiresHfToken: true,
    recommended: true,
    summary:
      'Multimodal instruction-tuned Gemma 4 edge bundle with 32K context, XNNPack CPU + GPU acceleration, and native image + math understanding.',
  },
  {
    id: 'qwen-2-5-math-1-5b-gguf',
    name: 'Qwen 2.5 Math 1.5B (Gauthmath Mode)',
    family: 'Qwen',
    engine: 'gguf',
    formatLabel: 'GGUF Math Q4_K_M',
    repoId: 'bartowski/Qwen2.5-Math-1.5B-Instruct-GGUF',
    downloadUrl:
      'https://huggingface.co/bartowski/Qwen2.5-Math-1.5B-Instruct-GGUF/resolve/main/Qwen2.5-Math-1.5B-Instruct-Q4_K_M.gguf',
    filename: 'Qwen2.5-Math-1.5B-Instruct-Q4_K_M.gguf',
    sizeGb: 0.99,
    minRamGb: 4,
    supportsVision: false,
    supportsMathSolver: true,
    requiresHfToken: false,
    recommended: true,
    summary:
      'Dedicated step-by-step math & homework solver GGUF model (algebra, calculus, equations) for Gauthmath-style offline explanations without HF token.',
  },
  {
    id: 'llama-3-2-3b-gguf',
    name: 'Llama 3.2 3B Instruct',
    family: 'Llama',
    engine: 'gguf',
    formatLabel: 'GGUF Q4_K_M',
    repoId: 'bartowski/Llama-3.2-3B-Instruct-GGUF',
    downloadUrl:
      'https://huggingface.co/bartowski/Llama-3.2-3B-Instruct-GGUF/resolve/main/Llama-3.2-3B-Instruct-Q4_K_M.gguf',
    filename: 'Llama-3.2-3B-Instruct-Q4_K_M.gguf',
    sizeGb: 2.02,
    minRamGb: 6,
    supportsVision: false,
    supportsMathSolver: false,
    requiresHfToken: false,
    recommended: true,
    summary:
      'Fast, ungated Ollama-compatible Llama GGUF model tuned for mobile ARM64 CPUs via llama.cpp without token setup.',
  },
  {
    id: 'qwen-2-5-vl-3b-gguf',
    name: 'Qwen 2.5 VL 3B Instruct',
    family: 'Qwen',
    engine: 'gguf',
    formatLabel: 'GGUF Vision Q4_K_M',
    repoId: 'ggml-org/Qwen2.5-VL-3B-Instruct-GGUF',
    downloadUrl:
      'https://huggingface.co/ggml-org/Qwen2.5-VL-3B-Instruct-GGUF/resolve/main/Qwen2.5-VL-3B-Instruct-Q4_K_M.gguf',
    filename: 'Qwen2.5-VL-3B-Instruct-Q4_K_M.gguf',
    sizeGb: 2.15,
    minRamGb: 6,
    supportsVision: true,
    supportsMathSolver: true,
    requiresHfToken: false,
    recommended: true,
    summary:
      'Open GGUF multimodal vision-language model for Snap & Solve photo math, receipts, and camera photos completely offline.',
  },
  {
    id: 'llama-3-2-1b-gguf',
    name: 'Llama 3.2 1B Instruct',
    family: 'Llama',
    engine: 'gguf',
    formatLabel: 'GGUF Q4_K_M',
    repoId: 'bartowski/Llama-3.2-1B-Instruct-GGUF',
    downloadUrl:
      'https://huggingface.co/bartowski/Llama-3.2-1B-Instruct-GGUF/resolve/main/Llama-3.2-1B-Instruct-Q4_K_M.gguf',
    filename: 'Llama-3.2-1B-Instruct-Q4_K_M.gguf',
    sizeGb: 0.81,
    minRamGb: 4,
    supportsVision: false,
    supportsMathSolver: false,
    requiresHfToken: false,
    recommended: false,
    summary:
      'Lightweight 1B GGUF build that runs comfortably on budget 4 GB RAM Android phones with low battery draw.',
  },
  {
    id: 'gemma-3-1b-litert',
    name: 'Gemma 3 1B IT',
    family: 'Gemma',
    engine: 'litert',
    formatLabel: 'LiteRT-LM (.task)',
    repoId: 'litert-community/Gemma3-1B-IT',
    downloadUrl:
      'https://huggingface.co/litert-community/Gemma3-1B-IT/resolve/main/gemma3-1b-it-int4.task',
    filename: 'gemma3-1b-it-int4.task',
    sizeGb: 0.56,
    minRamGb: 4,
    supportsVision: false,
    supportsMathSolver: false,
    requiresHfToken: true,
    recommended: false,
    summary:
      'Compact INT4 Gemma text model tailored for quick offline replies on entry-level Android hardware.',
  },
  {
    id: 'phi-3-5-mini-gguf',
    name: 'Phi-3.5 Mini Instruct',
    family: 'Phi',
    engine: 'gguf',
    formatLabel: 'GGUF Q4_K_M',
    repoId: 'bartowski/Phi-3.5-mini-instruct-GGUF',
    downloadUrl:
      'https://huggingface.co/bartowski/Phi-3.5-mini-instruct-GGUF/resolve/main/Phi-3.5-mini-instruct-Q4_K_M.gguf',
    filename: 'Phi-3.5-mini-instruct-Q4_K_M.gguf',
    sizeGb: 2.39,
    minRamGb: 6,
    supportsVision: false,
    supportsMathSolver: true,
    requiresHfToken: false,
    recommended: false,
    summary:
      'Strong reasoning, math, and coding GGUF weights compatible with both Ollama desktop and Android llama.cpp.',
  },
];

export const GITHUB_REFERENCE_REPOS: GitHubReferenceRepo[] = [
  {
    id: 'google-ai-edge-gallery',
    name: 'Google AI Edge Gallery',
    ownerRepo: 'google-ai-edge/gallery',
    url: 'https://github.com/google-ai-edge/gallery',
    license: 'Apache-2.0',
    focus: 'LiteRT-LM · Gemma 4 E2B · Ask Image',
    summary:
      'Official open-source Android app by Google showcasing offline Gemma models, visual Q&A, audio scribe, and benchmarking.',
  },
  {
    id: 'llama-cpp',
    name: 'llama.cpp',
    ownerRepo: 'ggml-org/llama.cpp',
    url: 'https://github.com/ggml-org/llama.cpp',
    license: 'MIT',
    focus: 'GGUF Runtime · ARM64 NEON · Ollama Core',
    summary:
      'Industry-standard C/C++ inference engine that powers Ollama and Android GGUF chat apps with zero cloud dependencies.',
  },
  {
    id: 'pocketpal-ai',
    name: 'PocketPal AI',
    ownerRepo: 'a-ghorbani/pocketpal-ai',
    url: 'https://github.com/a-ghorbani/pocketpal-ai',
    license: 'MIT',
    focus: 'Mobile GGUF Downloader · Llama & Qwen',
    summary:
      'Popular open-source mobile app for downloading Hugging Face GGUF models directly onto Android and iOS devices.',
  },
  {
    id: 'litert-lm',
    name: 'Google LiteRT-LM',
    ownerRepo: 'google-ai-edge/LiteRT-LM',
    url: 'https://github.com/google-ai-edge/LiteRT-LM',
    license: 'Apache-2.0',
    focus: 'Android SDK · Multimodal Gemma',
    summary:
      'Edge-optimized runtime library providing hardware-accelerated Gemma 4 E2B IT execution on Android.',
  },
];

export const BROWSER_MODELS: BrowserModelOption[] = [
  {
    id: 'smolvlm-256m',
    name: 'SmolVLM 256M Vision (Browser)',
    hfModelId: 'HuggingFaceTB/SmolVLM-256M-Instruct',
    task: 'vision-to-text',
    approxSizeMb: 310,
    supportsVision: true,
    summary:
      'Downloads once into browser cache and analyzes uploaded images + text questions completely offline via WebGPU/WASM.',
  },
  {
    id: 'qwen25-05b',
    name: 'Qwen 2.5 0.5B Instruct (Browser)',
    hfModelId: 'onnx-community/Qwen2.5-0.5B-Instruct',
    task: 'text-generation',
    approxSizeMb: 390,
    supportsVision: false,
    summary:
      'Lightweight multilingual text model cached locally in your browser for fast offline chat.',
  },
];
