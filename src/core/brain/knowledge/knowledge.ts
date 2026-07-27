import {
  ArchitecturePrinciple,
  ArchitectureStandard,
  ArchitectureStyle,
  DesignPattern,
  QualityAttribute,
  Technology,
  createKnowledgeRegistry,
  createPatternRegistry,
  createPrincipleRegistry,
  createQualityRegistry,
  createStandardRegistry,
  createStyleRegistry,
  createTechnologyRegistry,
} from '../../../core/architecture/index.js';
import { deepFreeze } from '../../deep-freeze.js';
import {
  KnowledgeCoverageReport,
  KnowledgePackageManifest,
  KnowledgeQuery,
  KnowledgeRecord,
  KnowledgeSearchResult,
  KnowledgeTaxonomy,
  RelationshipQuery,
  RelationshipTraversal,
} from './domain/index.js';
import { KnowledgeIndex, createKnowledgeIndex } from './indexing/index.js';
import { KnowledgeRepository } from './ports/index.js';
import {
  RelationshipIndex,
  createRelationshipIndex,
} from './relationships/index.js';
import { createPermanentKnowledgeRegistry } from './registry/index.js';
import { CoverageTracker, createCoverageTracker } from './services/index.js';

export interface KnowledgeSummary {
  principles: number;
  patterns: number;
  styles: number;
  standards: number;
  qualityAttributes: number;
  technologies: number;
  permanentRecords: number;
  permanentRelationships: number;
  installedPackages: number;
}

export interface KnowledgeOptions {
  repository?: KnowledgeRepository;
  index?: KnowledgeIndex;
  relationshipIndex?: RelationshipIndex;
  taxonomy?: KnowledgeTaxonomy;
  coverageTracker?: CoverageTracker;
}

export interface Knowledge {
  version: string;
  getSummary(): KnowledgeSummary;
  getPrinciples(): ArchitecturePrinciple[];
  getPatterns(): DesignPattern[];
  getStyles(): ArchitectureStyle[];
  getStandards(): ArchitectureStandard[];
  getQualityAttributes(): QualityAttribute[];
  getTechnologies(): Technology[];
  getRevision(): number;
  getAllRecords(): KnowledgeRecord[];
  getRecordById(id: string): KnowledgeRecord | undefined;
  search(query: KnowledgeQuery): KnowledgeSearchResult[];
  traverseRelationships(query: RelationshipQuery): RelationshipTraversal[];
  getInstalledPackages(): KnowledgePackageManifest[];
  getCoverage(): KnowledgeCoverageReport;
  getTaxonomy(): KnowledgeTaxonomy;
}

export const KNOWLEDGE_VERSION = '1.0.0';

export const createKnowledge = (options: KnowledgeOptions = {}): Knowledge => {
  const principleRegistry = createPrincipleRegistry();
  const patternRegistry = createPatternRegistry();
  const styleRegistry = createStyleRegistry();
  const standardRegistry = createStandardRegistry();
  const qualityRegistry = createQualityRegistry();
  const technologyRegistry = createTechnologyRegistry();
  const knowledgeRegistry = createKnowledgeRegistry();
  const repository = options.repository ?? createPermanentKnowledgeRegistry();
  const index = options.index ?? createKnowledgeIndex();
  const relationshipIndex =
    options.relationshipIndex ?? createRelationshipIndex();
  if (options.repository && (!options.index || !options.relationshipIndex)) {
    const records = repository.getAllRecords();
    if (!options.index) index.rebuild(records);
    if (!options.relationshipIndex) {
      relationshipIndex.rebuild(records, repository.getAllRelationships());
    }
  }
  const taxonomy: KnowledgeTaxonomy = structuredClone(
    options.taxonomy ?? {
      version: KNOWLEDGE_VERSION,
      domains: [],
    }
  );
  deepFreeze(taxonomy);
  const coverageTracker =
    options.coverageTracker ?? createCoverageTracker(taxonomy, repository);

  return {
    version: KNOWLEDGE_VERSION,
    getSummary: () => ({
      ...knowledgeRegistry.getSummary(),
      permanentRecords: repository.getAllRecords().length,
      permanentRelationships: repository.getAllRelationships().length,
      installedPackages: repository.getInstalledPackages().length,
    }),
    getPrinciples: () => principleRegistry.getAll(),
    getPatterns: () => patternRegistry.getAll(),
    getStyles: () => styleRegistry.getAll(),
    getStandards: () => standardRegistry.getAll(),
    getQualityAttributes: () => qualityRegistry.getAll(),
    getTechnologies: () => technologyRegistry.getAll(),
    getRevision: () => repository.getRevision(),
    getAllRecords: () => repository.getAllRecords(),
    getRecordById: (id) => repository.getRecordById(id),
    search: (query) =>
      index.search({
        ...query,
        statuses:
          query.statuses ??
          ['verified', 'needs-review', 'disputed', 'draft'],
      }),
    traverseRelationships: (query) => relationshipIndex.traverse(query),
    getInstalledPackages: () => repository.getInstalledPackages(),
    getCoverage: () => coverageTracker.getReport(),
    getTaxonomy: () => structuredClone(taxonomy),
  };
};
