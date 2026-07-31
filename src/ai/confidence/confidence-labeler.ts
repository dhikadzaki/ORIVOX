import type { AiConfidenceLabel, AiConfidencePolicy } from './confidence.types.js';

export const clampConfidenceScore = (score: number): number => {
  if (!Number.isFinite(score)) return 0;
  return Math.min(1, Math.max(0, score));
};

export const roundConfidenceScore = (score: number): number =>
  Math.round(clampConfidenceScore(score) * 100) / 100;

export const labelConfidenceScore = (
  score: number,
  policy?: Pick<AiConfidencePolicy, 'labelBoundaries'>
): AiConfidenceLabel => {
  const value = roundConfidenceScore(score);
  if (value === 0) return 'zero';
  const boundaries = policy?.labelBoundaries ?? { lowMin: 0.01, mediumMin: 0.5, highMin: 0.8 };
  if (value >= boundaries.highMin) return 'high';
  if (value >= boundaries.mediumMin) return 'medium';
  return 'low';
};
