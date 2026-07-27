import {
  KnowledgeRecord,
  KnowledgeRelationship,
  RelationshipQuery,
  RelationshipTraversal,
} from '../domain/index.js';

export interface RelationshipIndex {
  rebuild(
    records: KnowledgeRecord[],
    relationships: KnowledgeRelationship[]
  ): void;
  traverse(query: RelationshipQuery): RelationshipTraversal[];
  getRelationshipIds(): string[];
}

export const createRelationshipIndex = (): RelationshipIndex => {
  let recordById = new Map<string, KnowledgeRecord>();
  let relationshipList: KnowledgeRelationship[] = [];

  return {
    rebuild: (records, relationships): void => {
      recordById = new Map(
        structuredClone(records).map((record) => [record.id, record])
      );
      relationshipList = structuredClone(relationships);
    },
    getRelationshipIds: (): string[] =>
      relationshipList.map((relationship) => relationship.id).sort(),
    traverse: (query): RelationshipTraversal[] => {
      const direction = query.direction ?? 'outgoing';
      const requestedDepth = query.depth ?? 1;
      const maxDepth = Number.isFinite(requestedDepth)
        ? Math.max(1, Math.min(5, requestedDepth))
        : 1;
      const queue = [{ recordId: query.recordId, depth: 0 }];
      const visitedRecords = new Set([query.recordId]);
      const visitedRelationships = new Set<string>();
      const results: RelationshipTraversal[] = [];

      while (queue.length > 0) {
        const current = queue.shift();
        if (!current || current.depth >= maxDepth) continue;

        for (const relationship of relationshipList) {
          if (query.types && !query.types.includes(relationship.type)) continue;

          const isOutgoing = relationship.sourceId === current.recordId;
          const isIncoming = relationship.targetId === current.recordId;
          const matchesDirection =
            (direction === 'outgoing' && isOutgoing) ||
            (direction === 'incoming' && isIncoming) ||
            (direction === 'both' && (isOutgoing || isIncoming));
          if (!matchesDirection || visitedRelationships.has(relationship.id)) {
            continue;
          }

          const relatedId = isOutgoing
            ? relationship.targetId
            : relationship.sourceId;
          const relatedRecord = recordById.get(relatedId);
          if (!relatedRecord) continue;

          visitedRelationships.add(relationship.id);
          results.push({
            relationship: structuredClone(relationship),
            record: structuredClone(relatedRecord),
            depth: current.depth + 1,
          });

          if (!visitedRecords.has(relatedId)) {
            visitedRecords.add(relatedId);
            queue.push({ recordId: relatedId, depth: current.depth + 1 });
          }
        }
      }

      return results.sort(
        (left, right) =>
          left.depth - right.depth ||
          left.relationship.id.localeCompare(right.relationship.id)
      );
    },
  };
};
