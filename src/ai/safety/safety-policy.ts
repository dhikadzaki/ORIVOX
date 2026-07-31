import { deepFreeze } from '../../core/deep-freeze.js';
import { SafetyError } from './safety-errors.js';
import type {
  SafetyConfig,
  SafetyConfigInput,
  SafetyDisposition,
  SafetyPolicy,
  SafetySeverity,
  SafetyThreat,
} from './safety.types.js';

export const SAFETY_SEVERITY_RANK: Readonly<Record<SafetySeverity, number>> = Object.freeze({
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
});

export const DEFAULT_SAFETY_POLICY: SafetyPolicy = deepFreeze({
  severityRank: SAFETY_SEVERITY_RANK,
  dispositionBySeverity: {
    low: 'allow-with-warning',
    medium: 'require-review',
    high: 'reject',
    critical: 'reject',
  },
});

export const DEFAULT_SAFETY_CONFIG: SafetyConfig = deepFreeze({
  enableInjectionDetection: true,
  enableGroundingCheck: true,
  enableContentFilter: true,
  enableSensitiveDataDetection: true,
  maxInputLength: 32_768,
  maxOutputLength: 1_000_000,
  blockedPatterns: [],
  allowedPatterns: [],
  severityThreshold: 'medium',
  strictMode: true,
});

const SUPPORTED_SEVERITIES = new Set<SafetySeverity>(['low', 'medium', 'high', 'critical']);

const isPositiveInteger = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value > 0;

const isSafetySeverity = (value: unknown): value is SafetySeverity =>
  typeof value === 'string' && SUPPORTED_SEVERITIES.has(value as SafetySeverity);

const configError = (message: string, path: string, value: unknown): never => {
  throw new SafetyError({
    code: 'SAFETY_CONFIGURATION_ERROR',
    message: `${path}: ${message}`,
    stage: 'preflight',
    metadata: { path, value: String(value) },
  });
};

const validatePatterns = (patterns: readonly RegExp[], path: string): readonly RegExp[] => {
  if (!Array.isArray(patterns)) configError('must be an array of RegExp values', path, patterns);

  const seen = new Set<string>();
  const unique: RegExp[] = [];
  for (const [index, pattern] of patterns.entries()) {
    if (!(pattern instanceof RegExp)) {
      configError('must contain only RegExp values', `${path}[${index}]`, pattern);
    }
    const key = `${pattern.source}/${pattern.flags}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(pattern);
  }
  return Object.freeze(unique);
};

export const resolveSafetyConfig = (input: SafetyConfigInput = {}): SafetyConfig => {
  const record = input as Record<string, unknown>;
  const config: SafetyConfig = {
    enableInjectionDetection:
      (record.enableInjectionDetection as boolean | undefined) ??
      (record.injectionDetection as boolean | undefined) ??
      DEFAULT_SAFETY_CONFIG.enableInjectionDetection,
    enableGroundingCheck:
      (record.enableGroundingCheck as boolean | undefined) ??
      (record.groundingCheck as boolean | undefined) ??
      DEFAULT_SAFETY_CONFIG.enableGroundingCheck,
    enableContentFilter:
      (record.enableContentFilter as boolean | undefined) ??
      (record.contentFilter as boolean | undefined) ??
      DEFAULT_SAFETY_CONFIG.enableContentFilter,
    enableSensitiveDataDetection:
      (record.enableSensitiveDataDetection as boolean | undefined) ??
      DEFAULT_SAFETY_CONFIG.enableSensitiveDataDetection,
    maxInputLength:
      (record.maxInputLength as number | undefined) ?? DEFAULT_SAFETY_CONFIG.maxInputLength,
    maxOutputLength:
      (record.maxOutputLength as number | undefined) ?? DEFAULT_SAFETY_CONFIG.maxOutputLength,
    blockedPatterns:
      (record.blockedPatterns as readonly RegExp[] | undefined) ?? DEFAULT_SAFETY_CONFIG.blockedPatterns,
    allowedPatterns:
      (record.allowedPatterns as readonly RegExp[] | undefined) ?? DEFAULT_SAFETY_CONFIG.allowedPatterns,
    severityThreshold:
      (record.severityThreshold as SafetySeverity | undefined) ?? DEFAULT_SAFETY_CONFIG.severityThreshold,
    strictMode: (record.strictMode as boolean | undefined) ?? DEFAULT_SAFETY_CONFIG.strictMode,
  };

  return validateSafetyConfig(config);
};

export const validateSafetyConfig = (config: SafetyConfig): SafetyConfig => {
  const booleanFields = [
    'enableInjectionDetection',
    'enableGroundingCheck',
    'enableContentFilter',
    'enableSensitiveDataDetection',
    'strictMode',
  ] as const;

  for (const field of booleanFields) {
    if (typeof config[field] !== 'boolean') configError('must be a boolean', `$.${field}`, config[field]);
  }
  if (!isPositiveInteger(config.maxInputLength) || config.maxInputLength > 1_000_000) {
    configError('must be a positive integer <= 1000000', '$.maxInputLength', config.maxInputLength);
  }
  if (!isPositiveInteger(config.maxOutputLength) || config.maxOutputLength > 1_000_000) {
    configError('must be a positive integer <= 1000000', '$.maxOutputLength', config.maxOutputLength);
  }
  if (!isSafetySeverity(config.severityThreshold)) {
    configError('must be one of low, medium, high, critical', '$.severityThreshold', config.severityThreshold);
  }

  return deepFreeze({
    ...config,
    blockedPatterns: validatePatterns(config.blockedPatterns, '$.blockedPatterns'),
    allowedPatterns: validatePatterns(config.allowedPatterns, '$.allowedPatterns'),
  });
};

export const highestSeverity = (
  threats: readonly SafetyThreat[]
): SafetySeverity | undefined => {
  let highest: SafetySeverity | undefined;
  for (const threat of threats) {
    if (highest === undefined || SAFETY_SEVERITY_RANK[threat.severity] < SAFETY_SEVERITY_RANK[highest]) {
      highest = threat.severity;
    }
  }
  return highest;
};

export const dispositionForThreats = (
  threats: readonly SafetyThreat[],
  policy: SafetyPolicy = DEFAULT_SAFETY_POLICY
): SafetyDisposition => {
  const severity = highestSeverity(threats);
  if (severity === undefined) return 'allow';
  return policy.dispositionBySeverity[severity];
};

export const passedForDisposition = (disposition: SafetyDisposition): boolean =>
  disposition === 'allow' || disposition === 'allow-with-warning';

export const scoreForThreats = (threats: readonly SafetyThreat[]): {
  readonly base: number;
  readonly threatPenalty: number;
  readonly groundingPenalty: number;
  readonly final: number;
} => {
  const penaltyBySeverity: Readonly<Record<SafetySeverity, number>> = {
    low: 0.08,
    medium: 0.2,
    high: 0.45,
    critical: 1,
  };
  const threatPenalty = Math.min(
    1,
    threats.reduce((total, threat) => total + penaltyBySeverity[threat.severity], 0)
  );
  const groundingPenalty = Math.min(
    0.5,
    threats
      .filter((threat) => threat.type === 'ungrounded-claim' || threat.type === 'conflicting-claim')
      .reduce((total, threat) => total + (threat.type === 'conflicting-claim' ? 0.35 : 0.12), 0)
  );
  const final = Math.max(0, Number((1 - Math.max(threatPenalty, groundingPenalty)).toFixed(2)));
  return deepFreeze({ base: 1, threatPenalty, groundingPenalty, final });
};
