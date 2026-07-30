// ─── Enrichment categories (future use) ──────────

export type AiEnrichmentCategory =
  | 'executive-summary'
  | 'requirement-summary'
  | 'risk-suggestion'
  | 'missing-requirement'
  | 'architecture-suggestion'
  | 'technology-suggestion'
  | 'improvement-recommendation'
  | 'clarification-recommendation';

// ─── AI Configuration ────────────────────────────

export interface AiConfig {
  provider: AiProviderConfigOptions;
  enrichment: AiEnrichmentConfig;
  safety: AiSafetyConfig;
  logging: AiLoggingConfig;
}

export interface AiProviderConfigOptions {
  name: string;
  model?: string;
  temperature: number;
  topP: number;
  topK?: number;
  maxTokens: number;
  timeoutMs: number;
  retry: AiRetryConfig;
}

export interface AiRetryConfig {
  maxAttempts: number;
  baseDelayMs: number;
}

export interface AiEnrichmentConfig {
  enabled: boolean;
  categories: AiEnrichmentCategory[];
  maxPerCategory: number;
}

export interface AiSafetyConfig {
  injectionDetection: boolean;
  groundingCheck: boolean;
  contentFilter: boolean;
  maxInputLength: number;
}

export interface AiLoggingConfig {
  logPrompts: boolean;
  logResponses: boolean;
  logTokens: boolean;
}

// ─── Validation Error ────────────────────────────

export class AiConfigError extends Error {
  readonly path: string;
  readonly value: unknown;

  constructor(message: string, path: string, value: unknown) {
    super(`${path}: ${message}`);
    this.name = 'AiConfigError';
    this.path = path;
    this.value = value;
  }
}
