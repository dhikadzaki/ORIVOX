import { Conclusion, ValidationIssue } from '../brain.types.js';
import { Context } from '../context/index.js';

export interface Validation {
  validate(conclusions: Conclusion[], context: Context): ValidationIssue[];
}

export const createValidation = (): Validation => {
  return {
    validate: (
      conclusions: Conclusion[],
      context: Context
    ): ValidationIssue[] => {
      const issues: ValidationIssue[] = [];

      if (conclusions.length === 0) {
        issues.push({
          severity: 'warning',
          code: 'NO_CONCLUSIONS',
          message: 'No conclusions were produced. Reasoning may lack sufficient input.',
        });
      }

      if (!context.get('domain')) {
        issues.push({
          severity: 'info',
          code: 'MISSING_DOMAIN',
          message: 'Domain context is missing; retrieval may be less precise.',
        });
      }

      if (!context.get('requirements')) {
        issues.push({
          severity: 'info',
          code: 'MISSING_REQUIREMENTS',
          message: 'Requirements are missing; validation is limited.',
        });
      }

      const contradictions = conclusions.filter((c) =>
        conclusions.some(
          (other) =>
            c.id !== other.id &&
            c.content.toLowerCase().includes('modular monolith') &&
            other.content.toLowerCase().includes('microservices')
        )
      );

      if (contradictions.length > 0) {
        issues.push({
          severity: 'warning',
          code: 'POTENTIAL_CONTRADICTION',
          message: 'Conclusions contain both modular monolith and microservices references.',
        });
      }

      const lowConfidence = conclusions.filter((c) => c.confidence < 20);
      if (lowConfidence.length > 0) {
        issues.push({
          severity: 'info',
          code: 'LOW_CONFIDENCE',
          message: `${lowConfidence.length} conclusion(s) have low confidence.`,
        });
      }

      return issues;
    },
  };
};
