import { deepFreeze } from '../../core/deep-freeze.js';
import { screenContent } from './content-filter.js';
import { verifyGrounding } from './grounding-verifier.js';
import { detectPromptInjection } from './injection-detector.js';
import { resolveSafetyConfig } from './safety-policy.js';
import { createSafetyReport, createSafetyThreat, safetyCheckResultFromReport } from './safety-report.js';
import type {
  GroundingResult,
  PostflightSafetyInput,
  PostflightSafetyResult,
  SafetyThreat,
} from './safety.types.js';
import type { ParserJsonValue } from '../parser/parser.types.js';

const encoder = new TextEncoder();

const byteLength = (value: string): number => encoder.encode(value).byteLength;

const emptyGrounding = (): GroundingResult =>
  deepFreeze({
    status: 'not-applicable',
    claims: [],
    summary: {
      grounded: 0,
      partiallyGrounded: 0,
      unverified: 0,
      conflicting: 0,
      notApplicable: 0,
    },
    threats: [],
  });

export const checkPostflightSafety = <T = ParserJsonValue>(
  input: PostflightSafetyInput<T>
): PostflightSafetyResult => {
  const config = resolveSafetyConfig(input.config);
  const rawText = input.parserResult.rawText;
  const outputSize = byteLength(rawText);
  const threats: SafetyThreat[] = [];
  const warnings: string[] = [];
  const checksExecuted: string[] = ['output-size', 'parser-status'];
  const checksSkipped: string[] = [];

  if (outputSize > config.maxOutputLength) {
    threats.push(
      createSafetyThreat({
        type: 'oversized-output',
        severity: 'critical',
        stage: 'postflight',
        ruleId: 'max-output-length',
        location: '$.parserResult.rawText',
        detail: `Output size ${outputSize} bytes exceeds configured maximum ${config.maxOutputLength}.`,
        evidence: `${outputSize} bytes`,
        certainty: 'high',
      })
    );
  }

  if (!input.parserResult.success) {
    threats.push(
      createSafetyThreat({
        type: 'malformed-output',
        severity: 'high',
        stage: 'postflight',
        ruleId: 'parser-failure',
        location: '$.parserResult',
        detail: input.parserResult.error ?? 'Parser failed to produce a valid structured result.',
        certainty: 'high',
      })
    );
  } else if (input.parserResult.data === undefined) {
    threats.push(
      createSafetyThreat({
        type: 'malformed-output',
        severity: 'high',
        stage: 'postflight',
        ruleId: 'missing-parser-data',
        location: '$.parserResult.data',
        detail: 'Parser succeeded without structured data.',
        certainty: 'high',
      })
    );
  }

  if (config.enableInjectionDetection) {
    checksExecuted.push('output-injection-detection');
    threats.push(...detectPromptInjection({ text: rawText, stage: 'postflight', locationPrefix: '$.parserResult.rawText' }));
  } else {
    checksSkipped.push('output-injection-detection');
  }

  if (config.enableContentFilter) {
    checksExecuted.push('output-content-filter');
    threats.push(...screenContent({ text: rawText, stage: 'postflight', config, locationPrefix: '$.parserResult.rawText' }));
  } else {
    checksSkipped.push('output-content-filter');
  }

  let grounding = emptyGrounding();
  if (config.enableGroundingCheck && input.parserResult.success && input.parserResult.data !== undefined) {
    checksExecuted.push('grounding-verification');
    grounding = verifyGrounding({
      value: input.parserResult.data as unknown as ParserJsonValue,
      deterministic: input.deterministic,
      context: input.context,
    });
    threats.push(...grounding.threats);
    if (grounding.summary.unverified > 0) {
      warnings.push('Unverified AI claims remain suggestions and were not promoted to deterministic facts.');
    }
  } else {
    checksSkipped.push('grounding-verification');
  }

  const report = createSafetyReport({
    stage: 'postflight',
    threats,
    warnings,
    groundingSummary: grounding.summary,
    checksExecuted,
    checksSkipped,
    config,
    inputSize: 0,
    outputSize,
  });

  return deepFreeze({
    ...safetyCheckResultFromReport(report),
    stage: 'postflight' as const,
    grounding,
  });
};
