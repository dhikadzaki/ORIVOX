import {
  KnowledgeQuery,
  KnowledgeRecord,
  KnowledgeSearchResult,
} from '../domain/index.js';

export interface KnowledgeIndex {
  rebuild(records: KnowledgeRecord[]): void;
  search(query: KnowledgeQuery): KnowledgeSearchResult[];
  getRecordIds(): string[];
}

const tokenize = (text: string): string[] => {
  const terms =
    text.normalize('NFKC').toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
  return Array.from(
    new Set(
      terms.filter(
        (term) => term.length > 2 || /[^\x00-\x7f]/.test(term)
      )
    )
  );
};

const scoreField = (
  field: string,
  fieldName: string,
  tokens: string[],
  weight: number,
  matchedFields: Set<string>
): number => {
  const normalized = field.normalize('NFKC').toLowerCase();
  const matches = tokens.filter((token) => normalized.includes(token)).length;
  if (matches > 0) matchedFields.add(fieldName);
  return matches * weight;
};

export const createKnowledgeIndex = (): KnowledgeIndex => {
  let indexedRecords: KnowledgeRecord[] = [];

  return {
    rebuild: (records: KnowledgeRecord[]): void => {
      indexedRecords = structuredClone(records);
    },
    getRecordIds: (): string[] =>
      indexedRecords.map((record) => record.id).sort(),
    search: (query: KnowledgeQuery): KnowledgeSearchResult[] => {
      const tokens = query.text ? tokenize(query.text) : [];
      const requestedLimit = query.limit ?? 20;
      const limit = Number.isFinite(requestedLimit)
        ? Math.max(1, Math.min(100, requestedLimit))
        : 20;
      const tags = query.tags?.map((tag) => tag.toLowerCase());

      return indexedRecords
        .filter((record) => {
          if (query.id && record.id !== query.id) return false;
          if (query.types && !query.types.includes(record.type)) return false;
          if (query.packageIds && !query.packageIds.includes(record.packageId)) {
            return false;
          }
          if (query.statuses && !query.statuses.includes(record.status)) {
            return false;
          }
          if (
            tags &&
            !tags.every((tag) =>
              record.tags.some(
                (recordTag) => recordTag.toLowerCase() === tag
              )
            )
          ) {
            return false;
          }
          return true;
        })
        .map((record): KnowledgeSearchResult => {
          const matchedFields = new Set<string>();
          let score = query.id === record.id ? 100 : 0;

          score += scoreField(record.name, 'name', tokens, 12, matchedFields);
          score += scoreField(record.id, 'id', tokens, 10, matchedFields);
          score += scoreField(
            record.tags.join(' '),
            'tags',
            tokens,
            8,
            matchedFields
          );
          score += scoreField(
            record.summary,
            'summary',
            tokens,
            6,
            matchedFields
          );
          score += scoreField(
            record.taxonomyIds.join(' '),
            'taxonomy',
            tokens,
            5,
            matchedFields
          );
          score += scoreField(
            record.description,
            'description',
            tokens,
            3,
            matchedFields
          );
          score += scoreField(
            [
              ...record.contexts,
              ...record.forces,
              ...record.benefits,
              ...record.liabilities,
              ...record.risks,
              ...record.contraindications,
            ].join(' '),
            'details',
            tokens,
            2,
            matchedFields
          );

          if (tokens.length === 0) score = Math.max(score, 1);
          return {
            record: structuredClone(record),
            score,
            matchedFields: Array.from(matchedFields).sort(),
          };
        })
        .filter((result) => tokens.length === 0 || result.score > 0)
        .sort(
          (left, right) =>
            right.score - left.score ||
            left.record.id.localeCompare(right.record.id)
        )
        .slice(0, limit);
    },
  };
};
