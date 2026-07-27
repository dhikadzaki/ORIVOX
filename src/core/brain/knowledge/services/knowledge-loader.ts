import {
  KnowledgePackage,
  KnowledgePackageManifest,
  KnowledgeTaxonomy,
  KnowledgeWorkQueue,
} from '../domain/index.js';
import { KnowledgePackageSource } from '../ports/index.js';

export interface KnowledgeLoader {
  discover(): KnowledgePackageManifest[];
  load(packageId: string): KnowledgePackage;
  getTaxonomy(): KnowledgeTaxonomy;
  getWorkQueue(): KnowledgeWorkQueue;
  getSchemas(): Record<string, unknown>;
}

export const createKnowledgeLoader = (
  source: KnowledgePackageSource
): KnowledgeLoader => ({
  discover: () => structuredClone(source.discoverManifests()),
  load: (packageId) => {
    const knowledgePackage = source.loadPackage(packageId);
    if (!knowledgePackage) {
      throw new Error(`Knowledge package '${packageId}' was not found.`);
    }
    return structuredClone(knowledgePackage);
  },
  getTaxonomy: () => structuredClone(source.getTaxonomy()),
  getWorkQueue: () => structuredClone(source.getWorkQueue()),
  getSchemas: () => structuredClone(source.getSchemas()),
});
