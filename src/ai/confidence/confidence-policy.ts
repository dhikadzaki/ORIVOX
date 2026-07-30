import { deepFreeze } from '../../core/deep-freeze.js';
import { ConfidenceError } from './confidence-errors.js';
import type { AiConfidenceFactorName, AiConfidencePolicy } from './confidence.types.js';

export const AI_CONFIDENCE_FACTOR_NAMES = Object.freeze([
  'grounding',
  'evidence',
  'consistency',
  'specificity',
  'parser-quality',
  'safety',
  'provenance',
  'completeness',
] as const satisfies readonly AiConfidenceFactorName[]);

export const DEFAULT_AI_CONFIDENCE_FACTOR_WEIGHTS: Readonly<Record<AiConfidenceFactorName, number>> = deepFreeze({
  grounding: 0.28,
  evidence: 0.18,
  consistency: 0.14,
  specificity: 0.1,
  'parser-quality': 0.1,
  safety: 0.1,
  provenance: 0.05,
  completeness: 0.05,
});

export const DEFAULT_AI_CONFIDENCE_POLICY: AiConfidencePolicy = deepFreeze({
  factorWeights: DEFAULT_AI_CONFIDENCE_FACTOR_WEIGHTS,
  labelBoundaries: { lowMin: 0.01, mediumMin: 0.5, highMin: 0.8 },
  groundingScores: {
    grounded: 1,
    'partially-grounded': 0.7,
    unverified: 0.35,
    'not-applicable': 0.6,
    conflicting: 0,
  },
  safetyScores: {
    allow: 1,
    'allow-with-warning': 0.7,
    'require-review': 0.35,
    reject: 0,
  },
  caps: {
    unverifiedGrounding: 0.49,
    partiallyGrounded: 0.79,
    requireReviewSafety: 0.49,
    missingProvenance: 0.79,
    recoveredParser: 0.79,
  },
  specificity: {
    minimumMeaningfulWords: 3,
    concreteWords: ['order', 'status', 'audit', 'event', 'api', 'database', 'workflow', 'constraint', 'customer', 'admin'],
    vaguePatterns: [
      /^improve the system\.?$/iu,
      /^use best practices\.?$/iu,
      /^make it scalable\.?$/iu,
      /\btbd\b/iu,
      /\bplaceholder\b/iu,
    ],
  },
  minimumEvidenceCount: 1,
  strictMode: true,
});

const failPolicy = (message: string, metadata: Readonly<Record<string, string | number | boolean>> = {}): never => {
  throw new ConfidenceError({
    code: 'CONFIDENCE_CONFIGURATION_ERROR',
    message,
    metadata,
  });
};

const isScore = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1;

const validateScore = (value: unknown, path: string): number => {
  if (!isScore(value)) {
    failPolicy(`${path} must be a finite score between 0 and 1`, { path });
  }
  return value as number;
};

const validateWeights = (weights: Readonly<Record<AiConfidenceFactorName, number>>): Readonly<Record<AiConfidenceFactorName, number>> => {
  let total = 0;
  for (const name of AI_CONFIDENCE_FACTOR_NAMES) {
    const weight = weights[name];
    if (!isScore(weight)) {
      throw new ConfidenceError({
        code: 'INVALID_FACTOR_WEIGHT',
        message: `Invalid confidence factor weight for ${name}.`,
        factorName: name,
        metadata: { weight: String(weight) },
      });
    }
    total += weight;
  }
  if (Math.abs(total - 1) > 0.000_001) {
    throw new ConfidenceError({
      code: 'INVALID_FACTOR_WEIGHT',
      message: 'Confidence factor weights must sum to 1.0.',
      metadata: { total: Number(total.toFixed(6)) },
    });
  }
  return deepFreeze({ ...weights });
};

export const resolveAiConfidencePolicy = (
  input: Partial<AiConfidencePolicy> = {}
): AiConfidencePolicy => {
  const factorWeights = validateWeights({
    ...DEFAULT_AI_CONFIDENCE_POLICY.factorWeights,
    ...(input.factorWeights ?? {}),
  });
  const labelBoundaries = {
    ...DEFAULT_AI_CONFIDENCE_POLICY.labelBoundaries,
    ...(input.labelBoundaries ?? {}),
  };
  if (
    !isScore(labelBoundaries.lowMin) ||
    !isScore(labelBoundaries.mediumMin) ||
    !isScore(labelBoundaries.highMin) ||
    labelBoundaries.lowMin <= 0 ||
    !(labelBoundaries.lowMin < labelBoundaries.mediumMin && labelBoundaries.mediumMin < labelBoundaries.highMin)
  ) {
    throw new ConfidenceError({
      code: 'INVALID_SCORE_BOUNDARY',
      message: 'Confidence label boundaries must be ordered scores with lowMin greater than zero.',
      metadata: {
        lowMin: String(labelBoundaries.lowMin),
        mediumMin: String(labelBoundaries.mediumMin),
        highMin: String(labelBoundaries.highMin),
      },
    });
  }

  const caps = {
    ...DEFAULT_AI_CONFIDENCE_POLICY.caps,
    ...(input.caps ?? {}),
  };
  validateScore(caps.unverifiedGrounding, '$.caps.unverifiedGrounding');
  validateScore(caps.partiallyGrounded, '$.caps.partiallyGrounded');
  validateScore(caps.requireReviewSafety, '$.caps.requireReviewSafety');
  validateScore(caps.missingProvenance, '$.caps.missingProvenance');
  validateScore(caps.recoveredParser, '$.caps.recoveredParser');

  const groundingScores = {
    ...DEFAULT_AI_CONFIDENCE_POLICY.groundingScores,
    ...(input.groundingScores ?? {}),
  };
  for (const [status, score] of Object.entries(groundingScores)) validateScore(score, `$.groundingScores.${status}`);

  const safetyScores = {
    ...DEFAULT_AI_CONFIDENCE_POLICY.safetyScores,
    ...(input.safetyScores ?? {}),
  };
  for (const [disposition, score] of Object.entries(safetyScores)) validateScore(score, `$.safetyScores.${disposition}`);

  const minimumEvidenceCount = input.minimumEvidenceCount ?? DEFAULT_AI_CONFIDENCE_POLICY.minimumEvidenceCount;
  if (!Number.isInteger(minimumEvidenceCount) || minimumEvidenceCount < 0) {
    failPolicy('minimumEvidenceCount must be a non-negative integer', { minimumEvidenceCount: String(minimumEvidenceCount) });
  }

  return deepFreeze({
    factorWeights,
    labelBoundaries,
    groundingScores,
    safetyScores,
    caps,
    specificity: {
      ...DEFAULT_AI_CONFIDENCE_POLICY.specificity,
      ...(input.specificity ?? {}),
    },
    minimumEvidenceCount,
    strictMode: input.strictMode ?? DEFAULT_AI_CONFIDENCE_POLICY.strictMode,
  });
};
