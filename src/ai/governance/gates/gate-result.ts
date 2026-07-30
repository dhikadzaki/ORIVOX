import type { GovernanceCategory, GovernanceEvidence, GovernanceEvidenceSource, GovernanceSeverity, QualityGateResult, QualityGateStatus } from '../models/index.js';

export const createGateEvidence = (details: {
  readonly source: GovernanceEvidenceSource;
  readonly ref: string;
  readonly label: string;
  readonly value?: string | number | boolean;
  readonly unit?: string;
}): GovernanceEvidence => Object.freeze({
  id: `${details.source}:${details.ref}:${details.label}:${details.value ?? 'none'}:${details.unit ?? 'none'}`,
  source: details.source,
  ref: details.ref,
  label: details.label,
  ...(details.value === undefined ? {} : { value: details.value }),
  ...(details.unit === undefined ? {} : { unit: details.unit }),
  safe: true,
});

export const createGateResult = (details: {
  readonly gateId: string;
  readonly name: string;
  readonly category: GovernanceCategory;
  readonly status: QualityGateStatus;
  readonly required: boolean;
  readonly severity: GovernanceSeverity;
  readonly evidence?: readonly GovernanceEvidence[];
  readonly findings?: readonly string[];
  readonly message: string;
}): QualityGateResult => Object.freeze({
  gateId: details.gateId,
  name: details.name,
  category: details.category,
  status: details.status,
  required: details.required,
  severity: details.severity,
  evidence: Object.freeze([...(details.evidence ?? [])]),
  findings: Object.freeze([...(details.findings ?? [])]),
  message: details.message,
});

export const skippedGateResult = (gateId: string, name: string, category: GovernanceCategory): QualityGateResult =>
  createGateResult({
    gateId,
    name,
    category,
    status: 'skipped',
    required: false,
    severity: 'info',
    evidence: [createGateEvidence({ source: 'policy', ref: gateId, label: 'disabled', value: true })],
    message: 'Gate skipped by resolved governance policy.',
  });
