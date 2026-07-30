import type { GovernanceEvidence, GovernanceEvidenceSource } from '../models/index.js';
import { deduplicateGovernanceEvidence } from './evidence-deduplicator.js';
import { createEvidenceId } from './evidence-id.js';
import { isSafeEvidence, isSafeEvidenceScalar, isSafeEvidenceText } from './evidence-safety.js';

export type EvidenceBindInput = Readonly<{
  source: GovernanceEvidenceSource;
  ref: string;
  label: string;
  value?: string | number | boolean;
  unit?: string;
}>;

const bindEvidence = (input: EvidenceBindInput, index: number): GovernanceEvidence => {
  const safe = isSafeEvidenceText(input.ref)
    && isSafeEvidenceText(input.label)
    && isSafeEvidenceScalar(input.value)
    && (input.unit === undefined || isSafeEvidenceText(input.unit));
  return Object.freeze({
    id: createEvidenceId(input.source, input.ref, index),
    source: input.source,
    ref: safe ? input.ref : 'unsafe.redacted',
    label: safe ? input.label : 'unsafe_redacted',
    ...(safe && input.value !== undefined ? { value: input.value } : {}),
    ...(safe && input.unit !== undefined ? { unit: input.unit } : {}),
    safe,
  });
};

export const bindGovernanceEvidence = (inputs: readonly EvidenceBindInput[]): readonly GovernanceEvidence[] => {
  const evidence = inputs.map((input, index) => bindEvidence(input, index + 1)).filter(isSafeEvidence);
  return deduplicateGovernanceEvidence(evidence);
};

export const bindMetricEvidence = (ref: string, label: string, value?: string | number | boolean, unit?: string): GovernanceEvidence =>
  bindEvidence({ source: 'metrics', ref, label, ...(value === undefined ? {} : { value }), ...(unit === undefined ? {} : { unit }) }, 1);

export const bindDiagnosticEvidence = (ref: string, label: string, value?: string | number | boolean): GovernanceEvidence =>
  bindEvidence({ source: 'diagnostics', ref, label, ...(value === undefined ? {} : { value }) }, 1);

export const bindReportEvidence = (ref: string, label: string, value?: string | number | boolean): GovernanceEvidence =>
  bindEvidence({ source: 'execution_report', ref, label, ...(value === undefined ? {} : { value }) }, 1);

export const bindPolicyEvidence = (ref: string, label: string, value?: string | number | boolean): GovernanceEvidence =>
  bindEvidence({ source: 'policy', ref, label, ...(value === undefined ? {} : { value }) }, 1);

export const bindValidatorEvidence = (ref: string, label: string, value?: string | number | boolean): GovernanceEvidence =>
  bindEvidence({ source: 'validator', ref, label, ...(value === undefined ? {} : { value }) }, 1);

export const bindGateEvidence = (ref: string, label: string, value?: string | number | boolean): GovernanceEvidence =>
  bindEvidence({ source: 'governance_engine', ref, label, ...(value === undefined ? {} : { value }) }, 1);
