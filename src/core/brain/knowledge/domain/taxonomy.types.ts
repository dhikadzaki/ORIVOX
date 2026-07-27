import { KnowledgeStatus } from './knowledge.types.js';

export interface KnowledgeTaxonomyUnit {
  id: string;
  name: string;
}

export interface KnowledgeTaxonomyDomain {
  id: string;
  name: string;
  description: string;
  packageId: string;
  units: KnowledgeTaxonomyUnit[];
}

export interface KnowledgeTaxonomy {
  version: string;
  domains: KnowledgeTaxonomyDomain[];
}

export type CoverageStatus =
  | 'not-started'
  | 'in-progress'
  | 'needs-review'
  | 'verified'
  | 'deprecated';

export interface KnowledgeCoverage {
  domainId: string;
  name: string;
  definedUnits: number;
  coveredUnits: number;
  percentage: number;
  status: CoverageStatus;
  recordStatuses: Partial<Record<KnowledgeStatus, number>>;
}

export interface KnowledgeCoverageReport {
  taxonomyVersion: string;
  generatedAt: string;
  totalDefinedUnits: number;
  totalCoveredUnits: number;
  percentage: number;
  domains: KnowledgeCoverage[];
}

export interface KnowledgeWorkQueueEntry {
  packageId: string;
  status: 'not-started' | 'in-progress' | 'needs-review';
  unitIds: string[];
}

export interface KnowledgeWorkQueue {
  version: string;
  reviewedAt: string;
  entries: KnowledgeWorkQueueEntry[];
}
