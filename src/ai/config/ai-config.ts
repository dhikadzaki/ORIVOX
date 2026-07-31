import type { AiConfig, AiProviderConfigOptions, AiRetryConfig } from './ai-config.types.js';
import { AiConfigError } from './ai-config.types.js';

// ─── Defaults ─────────────────────────────────────

export const DEFAULT_AI_CONFIG: AiConfig = {
  provider: {
    name: 'noop',
    model: undefined,
    temperature: 0.3,
    topP: 1.0,
    topK: undefined,
    maxTokens: 2048,
    timeoutMs: 30_000,
    retry: { maxAttempts: 2, baseDelayMs: 250 },
  },
  enrichment: {
    enabled: false,
    categories: [],
    maxPerCategory: 5,
  },
  safety: {
    injectionDetection: true,
    groundingCheck: true,
    contentFilter: true,
    maxInputLength: 32_768,
  },
  logging: {
    logPrompts: false,
    logResponses: false,
    logTokens: true,
  },
};

// ─── Environment variable prefix ──────────────────

const ENV_PREFIX = 'ORIVOX_AI_';
const LEGACY_ENV_PREFIX = 'ORIVOX_';

// ─── Validation ───────────────────────────────────

const fail = (path: string, message: string, value: unknown): never => {
  throw new AiConfigError(message, path, value);
};

const isFiniteNumber = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v);

const isPositiveInt = (v: unknown): v is number =>
  isFiniteNumber(v) && Number.isInteger(v) && v > 0;

const isNonNegativeInt = (v: unknown): v is number =>
  isFiniteNumber(v) && Number.isInteger(v) && v >= 0;

const isNumberBetween = (v: unknown, min: number, max: number): v is number =>
  isFiniteNumber(v) && v >= min && v <= max;

export const validateAiConfig = (data: unknown): AiConfig => {
  if (typeof data !== 'object' || data === null) {
    fail('$', 'must be an object', data);
  }
  const record = data as Record<string, unknown>;

  const allowedRoot = new Set(['provider', 'enrichment', 'safety', 'logging']);
  for (const key of Object.keys(record)) {
    if (!allowedRoot.has(key)) fail(`$.${key}`, 'unknown configuration field', record[key]);
  }

  const provider = record.provider;
  if (typeof provider !== 'object' || provider === null) {
    fail('$.provider', 'must be an object', provider);
  }
  const prv = provider as Record<string, unknown>;

  const allowedProvider = new Set(['name', 'model', 'temperature', 'topP', 'topK', 'maxTokens', 'timeoutMs', 'retry']);
  for (const key of Object.keys(prv)) {
    if (!allowedProvider.has(key)) fail(`$.provider.${key}`, 'unknown field', prv[key]);
  }
  if (typeof prv.name !== 'string' || prv.name.trim().length === 0) {
    fail('$.provider.name', 'must be a non-empty string', prv.name);
  }
  if (prv.model !== undefined && (typeof prv.model !== 'string' || prv.model.trim().length === 0)) {
    fail('$.provider.model', 'must be a non-empty string', prv.model);
  }
  if (!isNumberBetween(prv.temperature, 0, 2)) {
    fail('$.provider.temperature', 'must be a number between 0 and 2', prv.temperature);
  }
  if (!isNumberBetween(prv.topP, 0, 1)) {
    fail('$.provider.topP', 'must be a number between 0 and 1', prv.topP);
  }
  if (prv.topK !== undefined && !isPositiveInt(prv.topK)) {
    fail('$.provider.topK', 'must be a positive integer', prv.topK);
  }
  if (!isPositiveInt(prv.maxTokens) || (prv.maxTokens as number) > 1_000_000) {
    fail('$.provider.maxTokens', 'must be a positive integer <= 1000000', prv.maxTokens);
  }
  if (!isPositiveInt(prv.timeoutMs) || (prv.timeoutMs as number) > 300_000) {
    fail('$.provider.timeoutMs', 'must be a positive integer <= 300000', prv.timeoutMs);
  }

  const retry = prv.retry;
  if (typeof retry !== 'object' || retry === null) {
    fail('$.provider.retry', 'must be an object', retry);
  }
  const rt = retry as Record<string, unknown>;
  const allowedRetry = new Set(['maxAttempts', 'baseDelayMs']);
  for (const key of Object.keys(rt)) {
    if (!allowedRetry.has(key)) fail(`$.provider.retry.${key}`, 'unknown field', rt[key]);
  }
  if (!isPositiveInt(rt.maxAttempts) || (rt.maxAttempts as number) > 10) {
    fail('$.provider.retry.maxAttempts', 'must be a positive integer <= 10', rt.maxAttempts);
  }
  if (!isNonNegativeInt(rt.baseDelayMs) || (rt.baseDelayMs as number) > 30_000) {
    fail('$.provider.retry.baseDelayMs', 'must be a non-negative integer <= 30000', rt.baseDelayMs);
  }

  const enrichment = record.enrichment;
  if (enrichment !== undefined) {
    if (typeof enrichment !== 'object' || enrichment === null) fail('$.enrichment', 'must be an object', enrichment);
    const enr = enrichment as Record<string, unknown>;
    const allowedEnrich = new Set(['enabled', 'categories', 'maxPerCategory']);
    for (const key of Object.keys(enr)) if (!allowedEnrich.has(key)) fail(`$.enrichment.${key}`, 'unknown field', enr[key]);
  }

  const safety = record.safety;
  if (safety !== undefined) {
    if (typeof safety !== 'object' || safety === null) fail('$.safety', 'must be an object', safety);
    const sf = safety as Record<string, unknown>;
    const allowedSafe = new Set(['injectionDetection', 'groundingCheck', 'contentFilter', 'maxInputLength']);
    for (const key of Object.keys(sf)) if (!allowedSafe.has(key)) fail(`$.safety.${key}`, 'unknown field', sf[key]);
  }

  const logging = record.logging;
  if (logging !== undefined) {
    if (typeof logging !== 'object' || logging === null) fail('$.logging', 'must be an object', logging);
    const lg = logging as Record<string, unknown>;
    const allowedLog = new Set(['logPrompts', 'logResponses', 'logTokens']);
    for (const key of Object.keys(lg)) if (!allowedLog.has(key)) fail(`$.logging.${key}`, 'unknown field', lg[key]);
  }

  return data as AiConfig;
};

// ─── Deep merge (partial over defaults) ───────────

const mergeRetry = (base: AiRetryConfig, override?: Partial<AiRetryConfig>): AiRetryConfig => ({
  maxAttempts: override?.maxAttempts ?? base.maxAttempts,
  baseDelayMs: override?.baseDelayMs ?? base.baseDelayMs,
});

const mergeProvider = (
  base: AiProviderConfigOptions,
  override?: Partial<AiProviderConfigOptions>
): AiProviderConfigOptions => ({
  name: override?.name ?? base.name,
  model: override?.model !== undefined ? override.model : base.model,
  temperature: override?.temperature ?? base.temperature,
  topP: override?.topP ?? base.topP,
  topK: override?.topK !== undefined ? override.topK : base.topK,
  maxTokens: override?.maxTokens ?? base.maxTokens,
  timeoutMs: override?.timeoutMs ?? base.timeoutMs,
  retry: mergeRetry(base.retry, override?.retry),
});

export const mergeAiConfig = (base: AiConfig, partial: Partial<AiConfig>): AiConfig => ({
  provider: mergeProvider(base.provider, partial.provider),
  enrichment: { ...base.enrichment, ...partial.enrichment },
  safety: { ...base.safety, ...partial.safety },
  logging: { ...base.logging, ...partial.logging },
});

// ─── Read from environment ────────────────────────

const readEnvNumber = (key: string): number | undefined => {
  const raw = process.env[key];
  if (raw === undefined || raw === '') return undefined;
  const num = Number(raw);
  return Number.isFinite(num) ? num : undefined;
};

const readEnvBool = (key: string): boolean | undefined => {
  const raw = process.env[key];
  if (raw === undefined || raw === '') return undefined;
  return raw === '1' || raw.toLocaleLowerCase('en-US') === 'true';
};

const envVar = (...keys: string[]): string | undefined => {
  for (const key of keys) {
    const val = process.env[key];
    if (val !== undefined && val.trim().length > 0) return val.trim();
  }
  return undefined;
};

let _legacyWarned = false;

const warnLegacyEnv = (legacyKey: string, canonicalKey: string): void => {
  if (!_legacyWarned && process.env[legacyKey] !== undefined) {
    console.warn(`[deprecation] Environment variable ${legacyKey} is deprecated. Use ${canonicalKey} instead.`);
    _legacyWarned = true;
  }
};

export const resolveAiConfigFromEnv = (): Partial<AiConfig> => {
  const partial: Partial<AiConfig> = {};
  const p: Partial<AiProviderConfigOptions> = {};
  let hasProvider = false;

  const name = envVar(`${ENV_PREFIX}PROVIDER`, `${LEGACY_ENV_PREFIX}PROVIDER`);
  if (name !== undefined) {
    if (process.env[`${ENV_PREFIX}PROVIDER`] === undefined) warnLegacyEnv(`${LEGACY_ENV_PREFIX}PROVIDER`, `${ENV_PREFIX}PROVIDER`);
    p.name = name; hasProvider = true;
  }

  const model = envVar(`${ENV_PREFIX}MODEL`, `${LEGACY_ENV_PREFIX}MODEL`);
  if (model !== undefined) {
    if (process.env[`${ENV_PREFIX}MODEL`] === undefined) warnLegacyEnv(`${LEGACY_ENV_PREFIX}MODEL`, `${ENV_PREFIX}MODEL`);
    p.model = model; hasProvider = true;
  }

  const temp = readEnvNumber(`${ENV_PREFIX}TEMPERATURE`);
  if (temp !== undefined) { p.temperature = temp; hasProvider = true; }

  const topP = readEnvNumber(`${ENV_PREFIX}TOP_P`);
  if (topP !== undefined) { p.topP = topP; hasProvider = true; }

  const topK = readEnvNumber(`${ENV_PREFIX}TOP_K`);
  if (topK !== undefined) { p.topK = topK; hasProvider = true; }

  const maxTokens = readEnvNumber(`${ENV_PREFIX}MAX_TOKENS`);
  if (maxTokens !== undefined) { p.maxTokens = maxTokens; hasProvider = true; }

  const timeoutMs = readEnvNumber(`${ENV_PREFIX}TIMEOUT_MS`);
  if (timeoutMs !== undefined) { p.timeoutMs = timeoutMs; hasProvider = true; }

  const retryMax = readEnvNumber(`${ENV_PREFIX}RETRY_MAX_ATTEMPTS`);
  const retryDelay = readEnvNumber(`${ENV_PREFIX}RETRY_BASE_DELAY_MS`);
  if (retryMax !== undefined || retryDelay !== undefined) {
    p.retry = {
      maxAttempts: retryMax ?? DEFAULT_AI_CONFIG.provider.retry.maxAttempts,
      baseDelayMs: retryDelay ?? DEFAULT_AI_CONFIG.provider.retry.baseDelayMs,
    };
    hasProvider = true;
  }

  if (hasProvider) partial.provider = p as AiProviderConfigOptions;

  const enrich = readEnvBool(`${ENV_PREFIX}ENRICHMENT_ENABLED`);
  if (enrich !== undefined) partial.enrichment = { ...DEFAULT_AI_CONFIG.enrichment, enabled: enrich };

  const logTokens = readEnvBool(`${ENV_PREFIX}LOG_TOKENS`);
  if (logTokens !== undefined) partial.logging = { ...DEFAULT_AI_CONFIG.logging, logTokens };

  return partial;
};

// ─── Resolve: programmatic override → env → defaults ──

export const resolveAiConfig = (
  override?: Partial<AiConfig>
): AiConfig => {
  const fromEnv = resolveAiConfigFromEnv();
  const withEnv = mergeAiConfig(DEFAULT_AI_CONFIG, fromEnv);
  if (override === undefined) return validateAiConfig(withEnv);
  return validateAiConfig(mergeAiConfig(withEnv, override));
};
