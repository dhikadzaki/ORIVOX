import { readFileSync } from 'node:fs';

import {
  KnowledgePackage,
  KnowledgePackageManifest,
  KnowledgeTaxonomy,
  KnowledgeWorkQueue,
} from '../domain/index.js';
import { KnowledgePackageSource } from '../ports/index.js';

interface BundledKnowledgeData {
  foundationPackage: KnowledgePackage;
  plannedManifests: KnowledgePackageManifest[];
  taxonomy: KnowledgeTaxonomy;
  workQueue: KnowledgeWorkQueue;
  schemas: Record<string, unknown>;
}

const defaultDataRoot = new URL(
  '../../../../../data/knowledge/',
  import.meta.url
);

const readJson = (root: URL, relativePath: string): unknown => {
  return JSON.parse(readFileSync(new URL(relativePath, root), 'utf-8')) as unknown;
};

export const createBundledKnowledgePackageSource = (
  dataRoot: URL = defaultDataRoot
): KnowledgePackageSource => {
  let data: BundledKnowledgeData | undefined;
  const loadData = (): BundledKnowledgeData => {
    if (data) return data;
    data = {
      foundationPackage: {
        manifest: readJson(
          dataRoot,
          'packages/architecture-foundations/manifest.json'
        ),
        sources: readJson(
          dataRoot,
          'packages/architecture-foundations/sources.json'
        ),
        records: readJson(
          dataRoot,
          'packages/architecture-foundations/records.json'
        ),
        relationships: readJson(
          dataRoot,
          'packages/architecture-foundations/relationships.json'
        ),
      } as KnowledgePackage,
      plannedManifests: readJson(
        dataRoot,
        'manifests/catalog.json'
      ) as KnowledgePackageManifest[],
      taxonomy: readJson(
        dataRoot,
        'catalog/taxonomy.json'
      ) as KnowledgeTaxonomy,
      workQueue: readJson(
        dataRoot,
        'catalog/work-queue.json'
      ) as KnowledgeWorkQueue,
      schemas: {
        knowledgeRecord: readJson(
          dataRoot,
          'schemas/knowledge-record.schema.json'
        ),
        packageManifest: readJson(
          dataRoot,
          'schemas/package-manifest.schema.json'
        ),
        relationship: readJson(
          dataRoot,
          'schemas/relationship.schema.json'
        ),
        source: readJson(dataRoot, 'schemas/source.schema.json'),
        taxonomy: readJson(dataRoot, 'schemas/taxonomy.schema.json'),
        workQueue: readJson(dataRoot, 'schemas/work-queue.schema.json'),
      },
    };
    return data;
  };

  return {
    discoverManifests: () => {
      const current = loadData();
      return structuredClone([
        current.foundationPackage.manifest,
        ...current.plannedManifests,
      ]);
    },
    loadPackage: (packageId) => {
      const knowledgePackage = loadData().foundationPackage;
      return packageId === knowledgePackage.manifest.id
        ? structuredClone(knowledgePackage)
        : undefined;
    },
    getTaxonomy: () => structuredClone(loadData().taxonomy),
    getWorkQueue: () => structuredClone(loadData().workQueue),
    getSchemas: () => structuredClone(loadData().schemas),
  };
};
