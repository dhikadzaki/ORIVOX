import { Conclusion, DecisionOutput, ValidationIssue } from '../brain.types.js';

export interface Decision {
  decide(conclusions: Conclusion[], issues: ValidationIssue[]): DecisionOutput;
}

export const createDecision = (): Decision => {
  return {
    decide: (
      conclusions: Conclusion[],
      issues: ValidationIssue[]
    ): DecisionOutput => {
      const errors = issues.filter((i) => i.severity === 'error');
      if (errors.length > 0) {
        return {
          selected: 'none',
          reason: `Decision blocked by validation errors: ${errors.map((e) => e.message).join('; ')}`,
          confidence: 0,
        };
      }

      const sorted = [...conclusions].sort(
        (a, b) => b.confidence - a.confidence
      );
      const top = sorted[0];

      if (!top) {
        return {
          selected: 'none',
          reason: 'No conclusions available to make a decision.',
          confidence: 0,
        };
      }

      const warnings = issues.filter((i) => i.severity === 'warning').length;
      const confidence = Math.max(0, top.confidence - warnings * 10);

      return {
        selected: top.content,
        reason: `Selected the highest-confidence conclusion produced by ${top.source}.`,
        confidence,
      };
    },
  };
};
