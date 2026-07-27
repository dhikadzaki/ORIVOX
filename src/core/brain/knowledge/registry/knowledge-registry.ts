import { KnowledgePackage } from '../domain/index.js';
import {
  MutableKnowledgeRepository,
  KnowledgeRepository,
  KnowledgeRepositorySnapshot,
} from '../ports/index.js';
import { areKnowledgeValuesEqual } from '../services/knowledge-checksum.js';
import { compareSemanticVersions } from '../services/knowledge-version.js';

const clone = <T>(value: T): T => structuredClone(value);

export const createPermanentKnowledgeRegistry = (): MutableKnowledgeRepository => {
  let records = new Map<string, KnowledgePackage['records'][number]>();
  let relationships = new Map<
    string,
    KnowledgePackage['relationships'][number]
  >();
  let relationshipPackages = new Map<string, string>();
  let sources = new Map<string, KnowledgePackage['sources'][number]>();
  let sourcePackages = new Map<string, Set<string>>();
  let packages = new Map<string, KnowledgePackage['manifest']>();
  let revision = 0;

  const reader: KnowledgeRepository = {
    getRevision: () => revision,
    getRecordById: (id) => {
      const record = records.get(id);
      return record ? clone(record) : undefined;
    },
    getAllRecords: () => Array.from(records.values(), clone),
    getRecordsByPackage: (packageId) =>
      Array.from(records.values())
        .filter((record) => record.packageId === packageId)
        .map(clone),
    getRelationshipById: (id) => {
      const relationship = relationships.get(id);
      return relationship ? clone(relationship) : undefined;
    },
    getAllRelationships: () => Array.from(relationships.values(), clone),
    getRelationshipPackageId: (id) => relationshipPackages.get(id),
    getSourceById: (id) => {
      const source = sources.get(id);
      return source ? clone(source) : undefined;
    },
    getAllSources: () => Array.from(sources.values(), clone),
    getSourcePackageIds: (id) =>
      Array.from(sourcePackages.get(id) ?? []).sort(),
    getInstalledPackage: (packageId) => {
      const manifest = packages.get(packageId);
      return manifest ? clone(manifest) : undefined;
    },
    getInstalledPackages: () => Array.from(packages.values(), clone),
  };

  const createSnapshot = (): KnowledgeRepositorySnapshot => ({
    records: Array.from(records.values(), clone),
    relationships: Array.from(relationships.values(), clone),
    relationshipPackages: Array.from(relationshipPackages.entries(), clone),
    sources: Array.from(sources.values(), clone),
    sourcePackages: Array.from(sourcePackages, ([id, owners]) => [
      id,
      Array.from(owners).sort(),
    ]),
    packages: Array.from(packages.values(), clone),
  });

  const restoreSnapshot = (snapshot: KnowledgeRepositorySnapshot): void => {
    records = new Map(snapshot.records.map((record) => [record.id, clone(record)]));
    relationships = new Map(
      snapshot.relationships.map((relationship) => [
        relationship.id,
        clone(relationship),
      ])
    );
    relationshipPackages = new Map(clone(snapshot.relationshipPackages));
    sources = new Map(snapshot.sources.map((source) => [source.id, clone(source)]));
    sourcePackages = new Map(
      snapshot.sourcePackages.map(([id, owners]) => [id, new Set(owners)])
    );
    packages = new Map(
      snapshot.packages.map((manifest) => [manifest.id, clone(manifest)])
    );
    revision += 1;
  };

  return {
    ...reader,
    createSnapshot,
    restoreSnapshot,
    installPackage: (knowledgePackage: KnowledgePackage): void => {
      const packageId = knowledgePackage.manifest.id;
      const installedManifest = packages.get(packageId);
      if (
        installedManifest &&
        compareSemanticVersions(
          knowledgePackage.manifest.version,
          installedManifest.version
        ) <= 0
      ) {
        throw new Error(
          `Package ${packageId}@${knowledgePackage.manifest.version} must be newer than installed ${installedManifest.version}.`
        );
      }
      const nextRecords = new Map(records);
      const nextRelationships = new Map(relationships);
      const nextRelationshipPackages = new Map(relationshipPackages);
      const nextSources = new Map(sources);
      const nextSourcePackages = new Map(
        Array.from(sourcePackages, ([id, owners]) => [id, new Set(owners)])
      );
      const nextPackages = new Map(packages);

      for (const [recordId, record] of nextRecords) {
        if (record.packageId === packageId) nextRecords.delete(recordId);
      }
      for (const [relationshipId, owner] of nextRelationshipPackages) {
        if (owner === packageId) {
          nextRelationships.delete(relationshipId);
          nextRelationshipPackages.delete(relationshipId);
        }
      }
      for (const [sourceId, owners] of nextSourcePackages) {
        owners.delete(packageId);
        if (owners.size === 0) {
          nextSourcePackages.delete(sourceId);
          nextSources.delete(sourceId);
        }
      }

      for (const source of knowledgePackage.sources) {
        const existing = nextSources.get(source.id);
        if (existing && !areKnowledgeValuesEqual(existing, source)) {
          throw new Error(`Source ID '${source.id}' has conflicting metadata.`);
        }
        nextSources.set(source.id, clone(source));
        const owners = nextSourcePackages.get(source.id) ?? new Set<string>();
        owners.add(packageId);
        nextSourcePackages.set(source.id, owners);
      }
      for (const record of knowledgePackage.records) {
        const existing = nextRecords.get(record.id);
        if (existing) {
          throw new Error(
            `Record ID '${record.id}' is owned by package '${existing.packageId}'.`
          );
        }
        nextRecords.set(record.id, clone(record));
      }
      for (const relationship of knowledgePackage.relationships) {
        const owner = nextRelationshipPackages.get(relationship.id);
        if (owner) {
          throw new Error(
            `Relationship ID '${relationship.id}' is owned by package '${owner}'.`
          );
        }
        nextRelationships.set(relationship.id, clone(relationship));
        nextRelationshipPackages.set(relationship.id, packageId);
      }
      nextPackages.set(packageId, clone(knowledgePackage.manifest));

      for (const record of nextRecords.values()) {
        for (const reference of record.sources) {
          if (!nextSources.has(reference.sourceId)) {
            throw new Error(
              `Record '${record.id}' references missing source '${reference.sourceId}'.`
            );
          }
        }
      }
      for (const relationship of nextRelationships.values()) {
        if (
          !nextRecords.has(relationship.sourceId) ||
          !nextRecords.has(relationship.targetId)
        ) {
          throw new Error(
            `Relationship '${relationship.id}' has a missing endpoint.`
          );
        }
        for (const sourceId of relationship.evidenceReferences) {
          if (!nextSources.has(sourceId)) {
            throw new Error(
              `Relationship '${relationship.id}' references missing source '${sourceId}'.`
            );
          }
        }
      }

      records = nextRecords;
      relationships = nextRelationships;
      relationshipPackages = nextRelationshipPackages;
      sources = nextSources;
      sourcePackages = nextSourcePackages;
      packages = nextPackages;
      revision += 1;
    },
  };
};
