import type { RawConfidenceFactor, ConfidenceFactorInput } from './factor-calculator.js';
import { warning } from './factor-calculator.js';

export const calculateParserQualityFactor = (input: ConfidenceFactorInput): RawConfidenceFactor => {
  const parser = input.parserResult;
  if (parser === undefined) {
    return {
      name: 'parser-quality',
      score: 0,
      reason: 'Parser result is missing.',
      warnings: [warning('MISSING_PARSER_RESULT', 'Missing parser result forces zero confidence in strict policy.', input.suggestion, 'parser-quality')],
    };
  }
  if (!parser.success || parser.report.errors.length > 0) {
    return {
      name: 'parser-quality',
      score: 0,
      reason: 'Parser failed or reported validation errors.',
      warnings: [warning('PARSER_FAILURE', 'Failed parser output forces zero confidence.', input.suggestion, 'parser-quality')],
    };
  }
  const recoveryCount = parser.report.recoveredIssues.length;
  const warningCount = parser.report.warnings.length;
  if (recoveryCount === 0 && warningCount === 0) {
    return { name: 'parser-quality', score: 1, reason: 'Parser succeeded without recovery or warnings.' };
  }
  if (warningCount >= 2 || recoveryCount >= 3) {
    return {
      name: 'parser-quality',
      score: 0.45,
      reason: `Parser succeeded but reported ${recoveryCount} recovery issue(s) and ${warningCount} warning(s).`,
      warnings: [warning('WARNING_HEAVY_PARSE', 'Warning-heavy parser output lowers confidence.', input.suggestion, 'parser-quality')],
    };
  }
  return {
    name: 'parser-quality',
    score: 0.75,
    reason: `Parser succeeded with ${recoveryCount} recovery issue(s) and ${warningCount} warning(s).`,
    warnings: [warning('RECOVERED_PARSE', 'Recovered parser output cannot receive high confidence without a cap.', input.suggestion, 'parser-quality')],
  };
};
