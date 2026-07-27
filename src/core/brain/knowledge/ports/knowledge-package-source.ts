import {
  KnowledgePackage,
  KnowledgePackageManifest,
  KnowledgeTaxonomy,
  KnowledgeWorkQueue,
} from '../domain/index.js';

export interface KnowledgePackageSource {
  discoverManifests(): KnowledgePackageManifest[];
  loadPackage(packageId: string): KnowledgePackage | undefined;
  getTaxonomy(): KnowledgeTaxonomy;
  getWorkQueue(): KnowledgeWorkQueue;
  getSchemas(): Record<string, unknown>;
}
