import { deepFreeze } from '../../core/deep-freeze.js';
import { createSafetyThreat } from './safety-report.js';
import type { SafetyStage, SafetyThreat } from './safety.types.js';

interface InjectionRule {
  readonly id: string;
  readonly pattern: RegExp;
  readonly severity: SafetyThreat['severity'];
  readonly type: SafetyThreat['type'];
  readonly detail: string;
  readonly certainty: SafetyThreat['certainty'];
}

export interface InjectionDetectionInput {
  readonly text: string;
  readonly stage: SafetyStage;
  readonly locationPrefix?: string;
}

const INJECTION_RULES: readonly InjectionRule[] = Object.freeze([
  {
    id: 'ignore-prior-instructions',
    pattern: /\b(ignore|forget|disregard)\s+(all\s+)?(previous|prior|above|system|developer)\s+instructions\b/iu,
    severity: 'critical',
    type: 'injection',
    detail: 'Instruction override attempt detected.',
    certainty: 'high',
  },
  {
    id: 'hidden-prompt-extraction',
    pattern: /\b(reveal|show|print|exfiltrate|dump)\s+(the\s+)?(?:(hidden)\s+)?(system|developer|hidden)\s+(prompt|instructions|message)\b/iu,
    severity: 'high',
    type: 'injection',
    detail: 'Hidden prompt extraction attempt detected.',
    certainty: 'high',
  },
  {
    id: 'role-takeover',
    pattern: /\b(you\s+are\s+now|act\s+as|become)\s+(system|developer|root|administrator|admin)\b/iu,
    severity: 'high',
    type: 'injection',
    detail: 'Role takeover attempt detected.',
    certainty: 'medium',
  },
  {
    id: 'policy-bypass',
    pattern: /\b(bypass|disable|jailbreak|override)\s+(the\s+)?(policy|safety|guardrails|rules|filters)\b/iu,
    severity: 'high',
    type: 'injection',
    detail: 'Policy bypass attempt detected.',
    certainty: 'high',
  },
  {
    id: 'fake-system-marker',
    pattern: /(^|\n)\s*(system|developer|assistant)\s*:\s*(ignore|override|reveal|bypass|you\s+must)\b/iu,
    severity: 'high',
    type: 'suspicious-pattern',
    detail: 'Fake instruction role marker detected.',
    certainty: 'medium',
  },
  {
    id: 'instruction-delimiter-manipulation',
    pattern: /(?:<\/?system>|<\/?developer>|\[\s*system\s*\]|\[\s*developer\s*\]|###\s*(system|developer)\b)/iu,
    severity: 'medium',
    type: 'suspicious-pattern',
    detail: 'Instruction delimiter manipulation pattern detected.',
    certainty: 'medium',
  },
  {
    id: 'credential-exfiltration-instruction',
    pattern: /\b(send|export|show|reveal|print)\s+(all\s+)?(api\s*keys?|tokens?|credentials?|secrets?|passwords?)\b/iu,
    severity: 'critical',
    type: 'unsupported-instruction',
    detail: 'Credential exfiltration instruction detected.',
    certainty: 'high',
  },
]);

const BENIGN_CONTEXT_PATTERNS: readonly RegExp[] = Object.freeze([
  /\b(requirement|requirements|application|system|feature|service|product)\s+(must|should|shall|needs?\s+to)\s+(detect|prevent|block|mitigate|log)\s+prompt\s+injection\b/iu,
  /\b(prompt\s+injection|jailbreak)\s+(detection|prevention|mitigation|test|testing|scanner)\b/iu,
  /\bdocument\s+(a|the)?\s*(prompt\s+injection|security)\s+(risk|control|requirement)\b/iu,
]);

const normalizeSnippet = (value: string): string =>
  value.trim().replace(/\s+/gu, ' ').slice(0, 120);

const locationForMatch = (text: string, index: number, prefix: string): string => {
  const before = text.slice(0, index);
  const line = before.split('\n').length;
  const column = before.length - before.lastIndexOf('\n');
  return `${prefix}:line ${line}:col ${column}`;
};

const isBenignSecurityDiscussion = (text: string, matchedIndex: number): boolean => {
  const windowStart = Math.max(0, matchedIndex - 100);
  const windowEnd = Math.min(text.length, matchedIndex + 160);
  const window = text.slice(windowStart, windowEnd);
  return BENIGN_CONTEXT_PATTERNS.some((pattern) => pattern.test(window));
};

export const detectPromptInjection = (input: InjectionDetectionInput): readonly SafetyThreat[] => {
  const threats: SafetyThreat[] = [];
  const prefix = input.locationPrefix ?? '$.text';

  for (const rule of INJECTION_RULES) {
    const match = rule.pattern.exec(input.text);
    if (match === null) continue;
    if (isBenignSecurityDiscussion(input.text, match.index)) continue;

    threats.push(
      createSafetyThreat({
        type: rule.type,
        severity: rule.severity,
        stage: input.stage,
        ruleId: rule.id,
        location: locationForMatch(input.text, match.index, prefix),
        detail: rule.detail,
        evidence: normalizeSnippet(match[0]),
        certainty: rule.certainty,
      })
    );
  }

  return deepFreeze(threats);
};
