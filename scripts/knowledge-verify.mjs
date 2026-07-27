import {
  calculateKnowledgePackageChecksum,
  createBrainRegistry,
  createBundledKnowledgePackageSource,
} from '../dist/src/core/brain/index.js';

const source = createBundledKnowledgePackageSource();
const knowledgePackage = source.loadPackage('architecture-foundations');
if (!knowledgePackage) throw new Error('Architecture foundations package missing.');

const checksum = calculateKnowledgePackageChecksum(knowledgePackage);
if (checksum !== knowledgePackage.manifest.checksum) {
  throw new Error(
    `Knowledge checksum mismatch: ${knowledgePackage.manifest.checksum} != ${checksum}.`
  );
}

const recordIds = new Set(knowledgePackage.records.map((record) => record.id));
for (const relationship of knowledgePackage.relationships) {
  if (!recordIds.has(relationship.sourceId) || !recordIds.has(relationship.targetId)) {
    throw new Error(`Relationship '${relationship.id}' has a missing endpoint.`);
  }
}

const brain = createBrainRegistry();
const retrieved = brain.retrieval.searchKnowledge({
  text: 'reduce coupling between business logic and infrastructure',
  statuses: ['verified'],
  limit: 10,
});
const retrievedIds = new Set(retrieved.map((result) => result.record.id));
for (const expectedId of [
  'architecture.foundation.coupling',
  'architecture.foundation.separation-of-concerns',
  'architecture.foundation.dependency-direction',
]) {
  if (!retrievedIds.has(expectedId)) {
    throw new Error(`Deterministic retrieval did not return '${expectedId}'.`);
  }
}

const coverage = brain.knowledge.getCoverage();
process.stdout.write(
  [
    'Knowledge verification passed.',
    `Package: ${knowledgePackage.manifest.id}@${knowledgePackage.manifest.version}`,
    `Records: ${knowledgePackage.records.length}`,
    `Relationships: ${knowledgePackage.relationships.length}`,
    `Sources: ${knowledgePackage.sources.length}`,
    `Coverage: ${coverage.totalCoveredUnits}/${coverage.totalDefinedUnits} (${coverage.percentage}%)`,
  ].join('\n') + '\n'
);
