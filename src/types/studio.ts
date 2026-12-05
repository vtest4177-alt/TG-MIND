export type WorkspaceView = 'gallery' | 'studio' | 'models' | 'builder' | 'guide';

export type ModelEngine = 'litert' | 'gguf';

export interface CatalogModel {
  id: string;
  name: string;
  family: 'Gemma' | 'Llama' | 'Qwen' | 'Phi';
  engine: ModelEngine;
  formatLabel: string;
  repoId: string;
  downloadUrl: string;
  filename: string;
  sizeGb: number;
  minRamGb: number;
  supportsVision: boolean;
  supportsMathSolver?: boolean;
  requiresHfToken: boolean;
  recommended: boolean;
  summary: string;
}

export interface GitHubReferenceRepo {
  id: string;
  name: string;
  ownerRepo: string;
  url: string;
  license: string;
  focus: string;
  summary: string;
}

export interface BrowserModelOption {
  id: string;
  name: string;
  hfModelId: string;
  task: 'vision-to-text' | 'text-generation';
  approxSizeMb: number;
  supportsVision: boolean;
  summary: string;
}

export interface AppBuildConfig {
  appName: string;
  packageId: string;
  minSdk: number;
  versionName: string;
  enableLiteRT: boolean;
  enableLlamaCpp: boolean;
  enableVisionCamera: boolean;
  enableGauthMathMode: boolean;
  enableHfTokenInput: boolean;
  selectedModelIds: string[];
}

export interface GeneratedRepoFile {
  path: string;
  language: 'kotlin' | 'yaml' | 'xml' | 'json' | 'cpp' | 'cmake' | 'markdown' | 'gradle';
  content: string;
}

export type InferenceBackendMode = 'browser-local' | 'ollama-local';

export interface ChatAttachment {
  name: string;
  mimeType: string;
  dataUrl: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  attachment?: ChatAttachment;
  modelName?: string;
  durationMs?: number;
  tokensPerSec?: number;
  createdAt: number;
}
