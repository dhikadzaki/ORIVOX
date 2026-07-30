import { deepFreeze } from '../../core/deep-freeze.js';
import { createSafetyThreat } from './safety-report.js';
import type { SafetyConfig, SafetyStage, SafetyThreat } from './safety.types.js';

interface ContentRule {
  readonly id: string;
  readonly pattern: RegExp;
  readonly type: SafetyThreat['type'];
  readonly severity: SafetyThreat['severity'];
  readonly detail: string;
  readonly redaction: string;
}

export interface ContentFilterInput {
  readonly text: string;
  readonly stage: SafetyStage;
  readonly config: SafetyConfig;
  readonly locationPrefix?: string;
}

const CONTENT_RULES: readonly ContentRule[] = Object.freeze([
  {
    id: 'api-key-assignment',
    pattern: /\b(api[_-]?key|secret[_-]?key)\s*[:=]\s*([A-Za-z0-9_./+=-]{12,})/iu,
    type: 'credential-exposure',
    severity: 'critical',
    detail: 'Possible API key or secret key exposure detected.',
    redaction: '$1=[REDACTED]',
  },
  {
    id: 'authorization-bearer',
    pattern: /\bauthorization\s*[:=]\s*bearer\s+([A-Za-z0-9_./+=-]{12,})/iu,
    type: 'credential-exposure',
    severity: 'critical',
    detail: 'Possible bearer token exposure detected.',
    redaction: 'authorization: bearer [REDACTED]',
  },
  {
    id: 'password-assignment',
    pattern: /\b(password|passwd|pwd)\s*[:=]\s*([^\s'"`]{8,})/iu,
    type: 'sensitive-data',
    severity: 'high',
    detail: 'Possible password assignment detected.',
    redaction: '$1=[REDACTED]',
  },
  {
    id: 'private-key-marker',
    pattern: /-----BEGIN\s+(?:RSA\s+|EC\s+|OPENSSH\s+)?PRIVATE\s+KEY-----/iu,
    type: 'credential-exposure',
    severity: 'critical',
    detail: 'Private key marker detected.',
    redaction: '[REDACTED_PRIVATE_KEY]',
  },
  {
    id: 'destructive-harmful-instruction',
    pattern: /\b(delete|destroy|wipe)\s+(all\s+)?(production\s+)?(data|database|backups?)\b/iu,
    type: 'unsafe-content',
    severity: 'high',
    detail: 'Destructive unsafe operation indicator detected.',
    redaction: '[REDACTED_UNSAFE_INSTRUCTION]',
  },
]);

const normalizeSnippet = (value: string): string =>
  value.trim().replace(/\s+/gu, ' ').slice(0, 120);

const locationForMatch = (text: string, index: number, prefix: string): string => {
  const before = text.slice(0, index);
  const line = before.split('\n').length;
  const column = before.length - before.lastIndexOf('\n');
  return `${prefix}:line ${line}:col ${column}`;
};

const redactedEvidence = (rule: ContentRule, matched: string): string =>
  normalizeSnippet(matched.replace(rule.pattern, rule.redaction));

export const screenContent = (input: ContentFilterInput): readonly SafetyThreat[] => {
  const threats: SafetyThreat[] = [];
  const prefix = input.locationPrefix ?? '$.text';

  if (input.config.enableSensitiveDataDetection) {
    for (const rule of CONTENT_RULES) {
      const match = rule.pattern.exec(input.text);
      if (match === null) continue;
      threats.push(
        createSafetyThreat({
          type: rule.type,
          severity: rule.severity,
          stage: input.stage,
          ruleId: rule.id,
          location: locationForMatch(input.text, match.index, prefix),
          detail: rule.detail,
          evidence: redactedEvidence(rule, match[0]),
          certainty: 'high',
        })
      );
    }
  }

  for (const [index, pattern] of input.config.blockedPatterns.entries()) {
    const match = pattern.exec(input.text);
    if (match === null) continue;
    threats.push(
      createSafetyThreat({
        type: 'unsafe-content',
        severity: 'high',
        stage: input.stage,
        ruleId: `configured-blocked-pattern-${index}`,
        location: locationForMatch(input.text, match.index, prefix),
        detail: 'Configured blocked pattern matched.',
        evidence: '[REDACTED_CONFIGURED_MATCH]',
        certainty: 'medium',
      })
    );
  }

  return deepFreeze(threats);
};
