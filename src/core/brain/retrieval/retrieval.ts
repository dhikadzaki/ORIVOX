import { MemoryEntry, MemoryQuery } from '../brain.types.js';
import {
  Knowledge,
  KnowledgeQuery,
  KnowledgeRecord,
  KnowledgeSearchResult,
  RelationshipQuery,
  RelationshipTraversal,
} from '../knowledge/index.js';
import { Memory } from '../memory/index.js';

export interface RetrievalItem {
  source: 'knowledge' | 'memory';
  category: string;
  content: string;
  tags: string[];
  relevance: number;
  knowledgeId?: string;
  packageId?: string;
}

export interface Retrieval {
  search(request: string): RetrievalItem[];
  searchMemory(query: MemoryQuery): MemoryEntry[];
  getKnowledgeById(id: string): KnowledgeRecord | undefined;
  searchKnowledge(query: KnowledgeQuery): KnowledgeSearchResult[];
  traverseKnowledge(query: RelationshipQuery): RelationshipTraversal[];
}

export const createRetrieval = (
  knowledge: Knowledge,
  memory: Memory
): Retrieval => {
  const normalize = (text: string): string[] => {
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

  const scoreRelevance = (text: string, keywords: string[]): number => {
    const words = normalize(text);
    const matches = keywords.filter((keyword) =>
      words.some((word) => word.includes(keyword))
    );
    return matches.length;
  };

  return {
    search: (request: string): RetrievalItem[] => {
      const keywords = normalize(request);
      if (keywords.length === 0) return [];

      const items: RetrievalItem[] = [];

      for (const result of knowledge.search({
        text: request,
        statuses: ['verified'],
        limit: 10,
      })) {
        const relevance = scoreRelevance(
          [
            result.record.id,
            result.record.name,
            result.record.summary,
            result.record.description,
            ...result.record.tags,
            ...result.record.taxonomyIds,
            ...result.record.contexts,
            ...result.record.forces,
            ...result.record.benefits,
            ...result.record.liabilities,
            ...result.record.risks,
            ...result.record.contraindications,
          ].join(' '),
          keywords
        );
        if (relevance === 0) continue;
        items.push({
          source: 'knowledge',
          category: result.record.type,
          content: result.record.name,
          tags: result.record.tags,
          relevance,
          knowledgeId: result.record.id,
          packageId: result.record.packageId,
        });
      }

      const addKnowledge = (
        category: string,
        content: string,
        tags: string[]
      ) => {
        const relevance = scoreRelevance(content, keywords);
        if (relevance > 0) {
          items.push({
            source: 'knowledge',
            category,
            content,
            tags,
            relevance,
          });
        }
      };

      for (const principle of knowledge.getPrinciples()) {
        addKnowledge('principle', principle.name, [principle.id]);
      }
      for (const pattern of knowledge.getPatterns()) {
        addKnowledge('pattern', pattern.name, [pattern.category]);
      }
      for (const style of knowledge.getStyles()) {
        addKnowledge('style', style.name, [style.complexity]);
      }
      for (const standard of knowledge.getStandards()) {
        addKnowledge('standard', standard.name, [standard.scope]);
      }
      for (const quality of knowledge.getQualityAttributes()) {
        addKnowledge('quality', quality.name, [quality.id]);
      }
      for (const technology of knowledge.getTechnologies()) {
        addKnowledge('technology', technology.name, [technology.category]);
      }

      const memoryResults = memory.retrieve({
        keywords,
        limit: 10,
      });
      for (const entry of memoryResults) {
        if (
          entry.category === 'history' &&
          entry.tags.includes('cortex') &&
          entry.tags.includes('retrieval')
        ) {
          continue;
        }
        items.push({
          source: 'memory',
          category: entry.category,
          content: entry.content,
          tags: entry.tags,
          relevance: scoreRelevance(entry.content, keywords) + 1,
        });
      }

      const deduplicated = new Map<string, RetrievalItem>();
      for (const item of items) {
        const normalizedContent =
          normalize(item.content).join(' ') ||
          item.content.normalize('NFKC').trim().toLowerCase();
        const key =
          item.source === 'knowledge'
            ? `knowledge:${normalizedContent}`
            : `memory:${item.category}:${normalizedContent}`;
        const existing = deduplicated.get(key);
        const isPermanent = item.knowledgeId !== undefined;
        const existingIsPermanent = existing?.knowledgeId !== undefined;
        if (
          !existing ||
          (isPermanent && !existingIsPermanent) ||
          (isPermanent === existingIsPermanent &&
            item.relevance > existing.relevance)
        ) {
          deduplicated.set(key, item);
        }
      }

      return Array.from(deduplicated.values()).sort(
        (left, right) =>
          right.relevance - left.relevance ||
          left.content.localeCompare(right.content)
      );
    },
    searchMemory: (query: MemoryQuery): MemoryEntry[] => memory.retrieve(query),
    getKnowledgeById: (id) => knowledge.getRecordById(id),
    searchKnowledge: (query) => knowledge.search(query),
    traverseKnowledge: (query) => knowledge.traverseRelationships(query),
  };
};
