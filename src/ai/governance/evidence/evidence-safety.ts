import type { GovernanceEvidence, GovernanceEvidenceSource } from '../models/index.js';

const FORBIDDEN_TEXT = /raw|system|developer|response|chain|reasoning|secret|key|bearer|credential|auth|cookie|password|stack|sdk|unsafe|private/iu;

export const isSafeEvidenceScalar = (value: string | number | boolean | undefined): boolean => {
  if (value === undefined || typeof value === 'boolean') return true;
  if (typeof value === 'number') return Number.isFinite(value);
  return !FORBIDDEN_TEXT.test(value);
};

export const isSafeEvidenceText = (value: string): boolean => value.trim().length > 0 && !FORBIDDEN_TEXT.test(value);

export const isSafeEvidence = (evidence: GovernanceEvidence): boolean =>
  evidence.safe
  && isSafeEvidenceText(evidence.id)
  && isSafeEvidenceSource(evidence.source)
  && isSafeEvidenceText(evidence.ref)
  && isSafeEvidenceText(evidence.label)
  && isSafeEvidenceScalar(evidence.value)
  && (evidence.unit === undefined || isSafeEvidenceText(evidence.unit));

export const isSafeEvidenceSource = (source: GovernanceEvidenceSource): boolean => [
  'timeline',
  'metrics',
  'diagnostics',
  'execution_report',
  'policy',
  'validator',
  'governance_engine',
].includes(source);
