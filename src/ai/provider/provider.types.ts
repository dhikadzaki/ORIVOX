import type { AiConfig } from '../config/ai-config.types.js';

// ─── Capabilities ────────────────────────────────

export type AiProviderCapability =
  | 'chat'
  | 'structured-output'
  | 'streaming'
  | 'embedding'
  | 'tool-calling';

// ─── Message types ────────────────────────────────

export type AiMessageRole = 'system' | 'user' | 'assistant';

export interface AiMessage {
  role: AiMessageRole;
  content: string;
}

// ─── Request ──────────────────────────────────────

export interface AiRequest {
  messages: AiMessage[];
  config: AiConfig;
  signal?: AbortSignal;
}

// ─── Response ─────────────────────────────────────

export interface AiResponse {
  content: string;
  provider: string;
  model?: string;
  usage?: AiUsage;
  finishReason?: string;
}

export interface AiUsage {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
}

// ─── Chunk (future streaming) ─────────────────────

export interface AiChunk {
  content: string;
  done: boolean;
}

// ─── Health ───────────────────────────────────────

export interface AiProviderHealth {
  available: boolean;
  configured: boolean;
  provider: string;
  model?: string;
  capabilities: AiProviderCapability[];
  latencyMs?: number;
  message?: string;
}

// ─── Provider Contract ───────────────────────────

export interface AiProvider {
  readonly name: string;
  readonly config: AiConfig;

  isAvailable(): boolean;
  getCapabilities(): AiProviderCapability[];
  health(): Promise<AiProviderHealth>;
  chat(request: AiRequest): Promise<AiResponse>;
}

// ─── Descriptor ──────────────────────────────────

export interface AiProviderDescriptor {
  name: string;
  description: string;
  capabilities: AiProviderCapability[];
  defaultModel?: string;
  credentialEnv?: string;
  factory: (config: AiConfig) => AiProvider;
}

// ─── Registry Contract ───────────────────────────

export interface AiProviderRegistry {
  register(descriptor: AiProviderDescriptor): void;
  create(config: AiConfig): AiProvider;
  list(): readonly AiProviderDescriptor[];
  get(name: string): AiProviderDescriptor | undefined;
}
