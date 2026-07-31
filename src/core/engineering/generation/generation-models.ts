import type { EngineeringMetadata } from '../models.js';
import { ENGINEERING_SCHEMA_VERSION } from '../models.js';

export type GeneratedCodeArtifact = Readonly<{
  schemaVersion: typeof ENGINEERING_SCHEMA_VERSION;
  generationId: string;
  targetFilePath: string;
  language: string;
  framework?: string;
  sourceCode: string;
  checksum: string;
  provenance: string;
  providerModel?: string;
  tokenCount?: number;
  createdAt: string;
  metadata: EngineeringMetadata;
}>;

export type CodeGenerationRequest = Readonly<{
  specification: string;
  targetFilePath: string;
  language: string;
  framework?: string;
  existingCode?: string;
  localStyleConstraints?: readonly string[];
  architecturalConstraints?: readonly string[];
  publicContractConstraints?: readonly string[];
  dependencyConstraints?: readonly string[];
  securityConstraints?: readonly string[];
  maxTokens?: number;
  metadata?: Record<string, string | number | boolean | null>;
}>;

export type CodeSyntaxValidation = Readonly<{
  valid: boolean;
  errors: readonly string[];
  warnings: readonly string[];
}>;

export type ForbiddenConstruct = Readonly<{
  pattern: string;
  reason: string;
  line?: number;
}>;

export const createGenerationId = (id?: string): string =>
  id ?? `eng-gen-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
