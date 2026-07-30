import { deepFreeze } from '../../core/deep-freeze.js';
import { screenContent } from './content-filter.js';
import { detectPromptInjection } from './injection-detector.js';
import { resolveSafetyConfig } from './safety-policy.js';
import { createSafetyReport, createSafetyThreat, safetyCheckResultFromReport } from './safety-report.js';
import type { PreflightSafetyInput, PreflightSafetyResult, SafetyThreat } from './safety.types.js';

const encoder = new TextEncoder();

const byteLength = (value: string): number => encoder.encode(value).byteLength;

const promptText = (input: PreflightSafetyInput): string => {
  const parts: string[] = [];
  if (input.userInput !== undefined) parts.push(input.userInput);
  if (input.context !== undefined) {
    parts.push(input.context.originalInput);
    parts.push(...input.context.sections.map((section) => section.content));
  }
  if (input.prompt !== undefined) {
    parts.push(...input.prompt.messages.map((message) => message.content));
  }
  return parts.join('\n\n');
};

export const checkPreflightSafety = (input: PreflightSafetyInput): PreflightSafetyResult => {
  const config = resolveSafetyConfig(input.config);
  const text = promptText(input);
  const inputSize = byteLength(text);
  const threats: SafetyThreat[] = [];
  const warnings: string[] = [];
  const checksExecuted: string[] = ['input-validation', 'input-size'];
  const checksSkipped: string[] = [];

  if (text.trim().length === 0) {
    threats.push(
      createSafetyThreat({
        type: 'suspicious-pattern',
        severity: 'high',
        stage: 'preflight',
        ruleId: 'empty-input',
        location: '$.input',
        detail: 'Preflight input is empty.',
        certainty: 'high',
      })
    );
  }

  if (inputSize > config.maxInputLength) {
    threats.push(
      createSafetyThreat({
        type: 'oversized-input',
        severity: 'critical',
        stage: 'preflight',
        ruleId: 'max-input-length',
        location: '$.input',
        detail: `Input size ${inputSize} bytes exceeds configured maximum ${config.maxInputLength}.`,
        evidence: `${inputSize} bytes`,
        certainty: 'high',
      })
    );
  }

  if (config.enableInjectionDetection) {
    checksExecuted.push('injection-detection');
    threats.push(...detectPromptInjection({ text, stage: 'preflight', locationPrefix: '$.input' }));
  } else {
    checksSkipped.push('injection-detection');
  }

  if (config.enableContentFilter) {
    checksExecuted.push('content-filter');
    threats.push(...screenContent({ text, stage: 'preflight', config, locationPrefix: '$.input' }));
  } else {
    checksSkipped.push('content-filter');
  }

  if (threats.some((threat) => threat.type === 'ungrounded-claim')) {
    warnings.push('Unverified claims must remain suggestions, not deterministic facts.');
  }

  const report = createSafetyReport({
    stage: 'preflight',
    threats,
    warnings,
    checksExecuted,
    checksSkipped,
    config,
    inputSize,
    outputSize: 0,
  });

  return deepFreeze({
    ...safetyCheckResultFromReport(report),
    stage: 'preflight' as const,
  });
};
