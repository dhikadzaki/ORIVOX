export const normalizeEnrichmentText = (value: string): string =>
  value.normalize('NFKC').replace(/\s+/gu, ' ').trim();

export const normalizeEnrichmentKey = (value: string): string =>
  normalizeEnrichmentText(value).toLocaleLowerCase('en-US');

export const normalizeEvidence = (evidence: readonly string[]): readonly string[] => {
  const seen = new Set<string>();
  const normalized: string[] = [];
  for (const item of evidence) {
    const value = normalizeEnrichmentText(item);
    if (value.length === 0) continue;
    const key = normalizeEnrichmentKey(value);
    if (seen.has(key)) continue;
    seen.add(key);
    normalized.push(value);
  }
  return Object.freeze(normalized);
};
