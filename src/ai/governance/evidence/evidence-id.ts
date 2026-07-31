import type { GovernanceEvidenceSource } from '../models/index.js';

const normalizeEvidencePart = (value: string): string => {
  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, '.')
    .replace(/^\.+|\.+$/gu, '');
  return normalized.length === 0 ? 'unknown' : normalized;
};

export const createEvidenceId = (source: GovernanceEvidenceSource, ref: string, index: number): string => {
  const safeIndex = Math.max(0, Math.trunc(index)).toString().padStart(3, '0');
  return `ev.${normalizeEvidencePart(source)}.${normalizeEvidencePart(ref)}.${safeIndex}`;
};
