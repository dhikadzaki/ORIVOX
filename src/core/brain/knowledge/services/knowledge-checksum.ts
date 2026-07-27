import { KnowledgePackage } from '../domain/index.js';

export const canonicalizeKnowledgeValue = (value: unknown): string => {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map(canonicalizeKnowledgeValue).join(',')}]`;
  }

  const record = value as Record<string, unknown>;
  return `{${Object.keys(record)
    .sort()
    .map(
      (key) =>
        `${JSON.stringify(key)}:${canonicalizeKnowledgeValue(record[key])}`
    )
    .join(',')}}`;
};

export const areKnowledgeValuesEqual = (
  left: unknown,
  right: unknown
): boolean => {
  return canonicalizeKnowledgeValue(left) === canonicalizeKnowledgeValue(right);
};

export const calculateKnowledgePackageChecksum = (
  knowledgePackage: Pick<
    KnowledgePackage,
    'sources' | 'records' | 'relationships'
  >
): string => {
  const payload = canonicalizeKnowledgeValue({
    sources: knowledgePackage.sources,
    records: knowledgePackage.records,
    relationships: knowledgePackage.relationships,
  });

  let hash = 0x811c9dc5;
  for (let index = 0; index < payload.length; index += 1) {
    hash ^= payload.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }

  return `fnv1a32:${hash.toString(16).padStart(8, '0')}`;
};
