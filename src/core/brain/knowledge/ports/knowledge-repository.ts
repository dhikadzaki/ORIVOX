import {
  KnowledgePackage,
  KnowledgePackageManifest,
  KnowledgeRecord,
  KnowledgeRelationship,
  KnowledgeSource,
} from '../domain/index.js';

export interface KnowledgeRepository {
  getRevision(): number;
  getRecordById(id: string): KnowledgeRecord | undefined;
  getAllRecords(): KnowledgeRecord[];
  getRecordsByPackage(packageId: string): KnowledgeRecord[];
  getRelationshipById(id: string): KnowledgeRelationship | undefined;
  getAllRelationships(): KnowledgeRelationship[];
  getRelationshipPackageId(id: string): string | undefined;
  getSourceById(id: string): KnowledgeSource | undefined;
  getAllSources(): KnowledgeSource[];
  getSourcePackageIds(id: string): string[];
  getInstalledPackage(packageId: string): KnowledgePackageManifest | undefined;
  getInstalledPackages(): KnowledgePackageManifest[];
}

export interface KnowledgeRepositorySnapshot {
  records: KnowledgeRecord[];
  relationships: KnowledgeRelationship[];
  relationshipPackages: Array<[string, string]>;
  sources: KnowledgeSource[];
  sourcePackages: Array<[string, string[]]>;
  packages: KnowledgePackageManifest[];
}

export interface MutableKnowledgeRepository extends KnowledgeRepository {
  installPackage(knowledgePackage: KnowledgePackage): void;
  createSnapshot(): KnowledgeRepositorySnapshot;
  restoreSnapshot(snapshot: KnowledgeRepositorySnapshot): void;
}
