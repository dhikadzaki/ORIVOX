import assert from 'node:assert';
import { describe, it } from 'node:test';

import {
  KnowledgeRecord,
  KnowledgeRelationship,
  compareSemanticVersions,
  createKnowledgeIndex,
  createRelationshipIndex,
  isSupportedVersionRange,
  parseSemanticVersion,
  satisfiesVersionRange,
} from '../../../../src/core/brain/index.js';

const createRecord = (id: string, tags: string[] = []): KnowledgeRecord => ({
  id,
  type: 'architecture-foundation',
  name: id,
  summary: `Summary for ${id}.`,
  description: `Description for ${id}.`,
  status: 'verified',
  version: '1.0.0',
  packageId: 'test-package',
  taxonomyIds: [],
  tags,
  contexts: [],
  forces: [],
  benefits: [],
  liabilities: [],
  risks: [],
  contraindications: [],
  alternatives: [],
  qualityAttributes: [],
  relationshipIds: [],
  sources: [],
  disagreements: [],
  lastReviewedAt: '2026-07-27',
});

describe('knowledge utility reliability', () => {
  it('applies standard caret bounds for stable and major-zero versions', () => {
    assert(satisfiesVersionRange('1.2.3', '^1.2.3'));
    assert(satisfiesVersionRange('1.9.9', '^1.2.3'));
    assert(!satisfiesVersionRange('2.0.0', '^1.2.3'));

    assert(satisfiesVersionRange('0.2.3', '^0.2.3'));
    assert(satisfiesVersionRange('0.2.99', '^0.2.3'));
    assert(!satisfiesVersionRange('0.3.0', '^0.2.3'));

    assert(satisfiesVersionRange('0.0.3', '^0.0.3'));
    assert(!satisfiesVersionRange('0.0.4', '^0.0.3'));
  });

  it('rejects semantic versions with unsafe integer components', () => {
    const unsafe = '9007199254740992';
    const unsafeVersions = [
      `${unsafe}.0.0`,
      `0.${unsafe}.0`,
      `0.0.${unsafe}`,
    ];

    assert(parseSemanticVersion('9007199254740991.0.0'));
    for (const version of unsafeVersions) {
      assert.strictEqual(parseSemanticVersion(version), undefined);
      assert.strictEqual(isSupportedVersionRange(version), false);
      assert.strictEqual(satisfiesVersionRange(version, '*'), false);
    }
    assert.strictEqual(isSupportedVersionRange(`^${unsafe}.0.0`), false);
    assert.throws(() => compareSemanticVersions(`${unsafe}.0.0`, '1.0.0'));
  });

  it('uses the default search limit for every non-finite value', () => {
    const index = createKnowledgeIndex();
    index.rebuild(
      Array.from({ length: 25 }, (_, index) =>
        createRecord(`record-${String(index).padStart(2, '0')}`)
      )
    );

    for (const limit of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      assert.strictEqual(index.search({ limit }).length, 20);
    }
  });

  it('matches tags case-insensitively on both records and queries', () => {
    const index = createKnowledgeIndex();
    index.rebuild([createRecord('mixed-tag-record', ['MiXeD-TaG'])]);

    assert.strictEqual(index.search({ tags: ['mixed-tag'] }).length, 1);
    assert.strictEqual(index.search({ tags: ['MIXED-TAG'] }).length, 1);
  });

  it('uses the default traversal depth for every non-finite value', () => {
    const relationshipIndex = createRelationshipIndex();
    const records = [
      createRecord('node-0'),
      createRecord('node-1'),
      createRecord('node-2'),
    ];
    const relationships: KnowledgeRelationship[] = [
      {
        id: 'relationship-0-1',
        sourceId: 'node-0',
        type: 'supports',
        targetId: 'node-1',
        explanation: 'Node 0 supports node 1.',
        strength: 'strong',
        evidenceReferences: [],
      },
      {
        id: 'relationship-1-2',
        sourceId: 'node-1',
        type: 'supports',
        targetId: 'node-2',
        explanation: 'Node 1 supports node 2.',
        strength: 'strong',
        evidenceReferences: [],
      },
    ];
    relationshipIndex.rebuild(records, relationships);

    for (const depth of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      const traversed = relationshipIndex.traverse({
        recordId: 'node-0',
        direction: 'outgoing',
        depth,
      });

      assert.deepStrictEqual(
        traversed.map((result) => result.record.id),
        ['node-1']
      );
    }
  });
});
