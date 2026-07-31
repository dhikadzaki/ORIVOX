import { ENGINEERING_SCHEMA_VERSION, type EngineeringMetadata } from '../models.js';

export type SecurityControl =
  | 'input_validation'
  | 'output_encoding'
  | 'authentication'
  | 'authorization'
  | 'secret_handling'
  | 'cryptography'
  | 'path_handling'
  | 'command_execution'
  | 'injection'
  | 'ssrf'
  | 'deserialization'
  | 'file_upload'
  | 'logging'
  | 'data_exposure'
  | 'multi_tenant_isolation';

export type SecurityFinding = Readonly<{
  findingId: string;
  control: SecurityControl;
  severity: 'info' | 'low' | 'medium' | 'high' | 'critical';
  description: string;
  filePath?: string;
  recommendation: string;
  exploitability: number;
  cveReference?: string;
}>;

export type SecurityReviewResult = Readonly<{
  schemaVersion: typeof ENGINEERING_SCHEMA_VERSION;
  reviewId: string;
  findings: readonly SecurityFinding[];
  passed: boolean;
  reviewer: string;
  createdAt: string;
  metadata: EngineeringMetadata;
}>;

export const createSecurityReviewId = (id?: string): string =>
  id ?? `eng-sec-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
