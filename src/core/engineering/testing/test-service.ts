import { ENGINEERING_SCHEMA_VERSION, createEngineeringMetadata } from '../models.js';
import { type GeneratedTestArtifact, type TestTarget, type TestCategory, type TestPlan, createTestId, createTestPlanId } from './test-models.js';
import type { EngineeringResult } from '../errors.js';
import { createEngineeringResult, createEngineeringErrorResult, createEngineeringError } from '../errors.js';

export type TestGenerationService = Readonly<{
  planTests(targets: readonly TestTarget[]): EngineeringResult<TestPlan>;
  validateTestQuality(testCode: string, assertionCount: number): EngineeringResult<{ meaningful: boolean; warnings: readonly string[] }>;
  detectMeaninglessTests(testCode: string): EngineeringResult<readonly string[]>;
  detectDuplicateTests(testCode: string, existingTests: readonly string[]): EngineeringResult<readonly string[]>;
  createArtifact(targetFile: string, testFilePath: string, category: TestCategory, testCode: string, assertionCount: number): EngineeringResult<GeneratedTestArtifact>;
}>;

export const createTestGenerationService = (): TestGenerationService => {
  const planTests = (targets: readonly TestTarget[]): EngineeringResult<TestPlan> => {
    if (targets.length === 0) {
      return createEngineeringErrorResult(
        createEngineeringError('TEST_FAILED', 'At least one test target is required', undefined, 'TestGenerationService'),
      );
    }

    const plan: TestPlan = Object.freeze({
      schemaVersion: ENGINEERING_SCHEMA_VERSION,
      testPlanId: createTestPlanId(),
      targets: Object.freeze(targets.map(t => Object.freeze({ ...t, exportedSymbols: Object.freeze([...t.exportedSymbols]), behaviors: Object.freeze([...t.behaviors]), invariants: Object.freeze([...t.invariants]) }))),
      environmentRequirements: Object.freeze([]),
      serviceFakes: Object.freeze([]),
      realDependencies: Object.freeze([]),
      cleanupStrategy: 'after-each',
      timeoutMs: 30000,
      createdAt: new Date().toISOString(),
      metadata: createEngineeringMetadata(),
    });

    return createEngineeringResult(plan);
  };

  const validateTestQuality = (testCode: string, assertionCount: number): EngineeringResult<{ meaningful: boolean; warnings: readonly string[] }> => {
    const warnings: string[] = [];

    if (assertionCount === 0) {
      warnings.push('Test has no assertions');
    }

    if (testCode.includes('assert.ok(true') || testCode.includes('assert.strictEqual(1, 1')) {
      warnings.push('Test contains tautological assertions');
    }

    if (testCode.includes('// TODO') || testCode.includes('// FIXME')) {
      warnings.push('Test contains incomplete placeholders');
    }

    return createEngineeringResult(Object.freeze({
      meaningful: warnings.length === 0,
      warnings: Object.freeze(warnings),
    }));
  };

  const detectMeaninglessTests = (testCode: string): EngineeringResult<readonly string[]> => {
    const findings: string[] = [];

    if (testCode.includes('it.todo') || testCode.includes('test.todo')) {
      findings.push('Contains todo/skip tests');
    }
    if (!testCode.includes('assert') && !testCode.includes('expect')) {
      findings.push('No assertions found in test');
    }
    if (testCode.includes('console.log')) {
      findings.push('Contains console.log which may indicate debugging leftover');
    }

    return createEngineeringResult(Object.freeze(findings));
  };

  const detectDuplicateTests = (testCode: string, existingTests: readonly string[]): EngineeringResult<readonly string[]> => {
    const findings: string[] = [];

    for (const existing of existingTests) {
      const lines = existing.split('\n').filter(l => l.includes('test(') || l.includes("it('") || l.includes('it("'));
      for (const line of lines) {
        if (testCode.includes(line.trim())) {
          findings.push(`Duplicate test pattern: ${line.trim()}`);
        }
      }
    }

    return createEngineeringResult(Object.freeze(findings));
  };

  const createArtifact = (
    targetFile: string,
    testFilePath: string,
    category: TestCategory,
    testCode: string,
    assertionCount: number,
  ): EngineeringResult<GeneratedTestArtifact> => {
    const artifact: GeneratedTestArtifact = Object.freeze({
      schemaVersion: ENGINEERING_SCHEMA_VERSION,
      testId: createTestId(),
      targetFile,
      testFilePath,
      category,
      testCode,
      assertionCount,
      meaninglessScore: testCode.includes('assert.ok(true') ? 0.8 : 0,
      duplicateScore: 0,
      createdAt: new Date().toISOString(),
      metadata: createEngineeringMetadata(),
    });

    return createEngineeringResult(artifact);
  };

  return Object.freeze({
    planTests,
    validateTestQuality,
    detectMeaninglessTests,
    detectDuplicateTests,
    createArtifact,
  });
};
