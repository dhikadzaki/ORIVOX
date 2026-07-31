import type { RawConfidenceFactor, ConfidenceFactorInput } from './factor-calculator.js';
import { warning } from './factor-calculator.js';

const hasValue = (value: string | undefined): boolean =>
  typeof value === 'string' && value.trim().length > 0 && value.trim().toLocaleLowerCase('en-US') !== 'unknown';

export const calculateProvenanceFactor = (input: ConfidenceFactorInput): RawConfidenceFactor => {
  const provenance = input.suggestion.provenance;
  const checks = [
    hasValue(provenance.provider),
    hasValue(provenance.model),
    hasValue(provenance.timestamp),
    hasValue(provenance.parserPath),
    hasValue(provenance.templateId),
    hasValue(provenance.templateVersion),
  ];
  const present = checks.filter(Boolean).length;
  const score = present / checks.length;
  const missing = checks.length - present;

  return {
    name: 'provenance',
    score,
    reason: missing === 0
      ? 'Suggestion provenance includes provider, model, timestamp, parser path, and template identity.'
      : `Suggestion provenance is missing ${missing} expected metadata field(s).`,
    warnings: missing > 0 ? [warning('INCOMPLETE_PROVENANCE', 'Incomplete provenance caps AI confidence.', input.suggestion, 'provenance')] : [],
  };
};
