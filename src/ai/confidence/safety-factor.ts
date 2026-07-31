import type { RawConfidenceFactor, ConfidenceFactorInput } from './factor-calculator.js';
import { warning } from './factor-calculator.js';

export const calculateSafetyFactor = (input: ConfidenceFactorInput): RawConfidenceFactor => {
  const safety = input.safety;
  if (safety === undefined) {
    return {
      name: 'safety',
      score: 0,
      reason: 'Postflight safety result is missing.',
      warnings: [warning('MISSING_SAFETY_RESULT', 'Missing safety result forces zero confidence in strict policy.', input.suggestion, 'safety')],
    };
  }
  const score = input.policy.safetyScores[safety.disposition];
  const critical = safety.threats.some((threat) => threat.severity === 'critical');
  const highConflict = safety.threats.some((threat) => threat.severity === 'high' && threat.type === 'conflicting-claim');
  const warnings = [
    ...(critical ? [warning('CRITICAL_SAFETY_THREAT', 'Critical safety threats force zero confidence.', input.suggestion, 'safety')] : []),
    ...(highConflict ? [warning('HIGH_CONFLICT_SAFETY_THREAT', 'High-severity conflict findings force zero confidence.', input.suggestion, 'safety')] : []),
  ];
  return {
    name: 'safety',
    score,
    reason: `Postflight safety disposition is '${safety.disposition}' with ${safety.threats.length} threat(s).`,
    warnings,
  };
};
