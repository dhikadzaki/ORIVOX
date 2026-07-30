import { ENGINEERING_SCHEMA_VERSION, type EngineeringMetadata } from '../models.js';

export type BuildProfile = 'clean' | 'incremental';

export type BuildResult = Readonly<{
  schemaVersion: typeof ENGINEERING_SCHEMA_VERSION;
  buildId: string;
  success: boolean;
  profile: BuildProfile;
  typecheckPassed: boolean;
  lintPassed: boolean;
  compilePassed: boolean;
  bundlePassed?: boolean;
  errors: readonly string[];
  warnings: readonly string[];
  durationMs: number;
  artifactPath?: string;
  artifactChecksum?: string;
  timestamp: string;
  metadata: EngineeringMetadata;
}>;

export const createBuildId = (id?: string): string =>
  id ?? `eng-build-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
