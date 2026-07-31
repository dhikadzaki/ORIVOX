import { ENGINEERING_SCHEMA_VERSION, type EngineeringMetadata } from '../models.js';

export type TestCategory = 'unit' | 'integration' | 'contract' | 'e2e' | 'security' | 'migration' | 'performance';

export type TestTarget = Readonly<{
  filePath: string;
  exportedSymbols: readonly string[];
  behaviors: readonly string[];
  invariants: readonly string[];
}>;

export type GeneratedTestArtifact = Readonly<{
  schemaVersion: typeof ENGINEERING_SCHEMA_VERSION;
  testId: string;
  targetFile: string;
  testFilePath: string;
  category: TestCategory;
  testCode: string;
  assertionCount: number;
  meaninglessScore: number;
  duplicateScore: number;
  createdAt: string;
  metadata: EngineeringMetadata;
}>;

export type TestPlan = Readonly<{
  schemaVersion: typeof ENGINEERING_SCHEMA_VERSION;
  testPlanId: string;
  targets: readonly TestTarget[];
  environmentRequirements: readonly string[];
  serviceFakes: readonly string[];
  realDependencies: readonly string[];
  cleanupStrategy: string;
  timeoutMs: number;
  createdAt: string;
  metadata: EngineeringMetadata;
}>;

export type TestExecutionResult = Readonly<{
  passed: number;
  failed: number;
  skipped: number;
  flaky: readonly string[];
  durationMs: number;
  evidenceFile?: string;
  timestamp: string;
}>;

export const createTestId = (id?: string): string =>
  id ?? `eng-test-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export const createTestPlanId = (id?: string): string =>
  id ?? `eng-testplan-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
