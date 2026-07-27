import {
  KnowledgeRecord,
  KnowledgeRelationship,
  KnowledgeSource,
} from './knowledge.types.js';

export interface KnowledgePackageDependency {
  id: string;
  versionRange: string;
}

export interface KnowledgePackageManifest {
  id: string;
  name: string;
  version: string;
  description: string;
  dependencies: KnowledgePackageDependency[];
  knowledgeCount: number;
  relationshipCount: number;
  sourceCount: number;
  checksum: string;
  status: 'draft' | 'ready' | 'deprecated';
  taxonomyDomains: string[];
  lastReviewedAt: string;
}

export interface KnowledgePackage {
  manifest: KnowledgePackageManifest;
  sources: KnowledgeSource[];
  records: KnowledgeRecord[];
  relationships: KnowledgeRelationship[];
}

export type PackageInstallStage =
  | 'manifest-validation'
  | 'dependency-validation'
  | 'record-validation'
  | 'relationship-validation'
  | 'duplicate-detection'
  | 'record-installation'
  | 'relationship-installation'
  | 'indexing'
  | 'integrity-check'
  | 'registry-update'
  | 'ready';

export interface PackageProgressEvent {
  stage: PackageInstallStage;
  completedUnits: number;
  totalUnits: number;
  percentage: number;
  message: string;
}

export interface PackageInstallResult {
  packageId: string;
  version: string;
  installed: boolean;
  upgraded: boolean;
  recordsInstalled: number;
  relationshipsInstalled: number;
  progress: PackageProgressEvent[];
  errors: string[];
}
