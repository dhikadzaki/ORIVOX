import assert from 'node:assert/strict';
import test from 'node:test';
import { createCodeGenerationService } from '../../../src/core/engineering/generation/generation-service.js';
import { createPatchService } from '../../../src/core/engineering/patch/patch-service.js';
import { createTestGenerationService } from '../../../src/core/engineering/testing/test-service.js';
import { createBuildService } from '../../../src/core/engineering/build/build-service.js';
import { createDebuggingService } from '../../../src/core/engineering/debugging/debugging-service.js';
import { createReviewService } from '../../../src/core/engineering/review/review-service.js';
import { createSecurityService } from '../../../src/core/engineering/security/security-service.js';
import { createSupplyChainService } from '../../../src/core/engineering/supply-chain/supply-chain-service.js';
import { createMigrationService } from '../../../src/core/engineering/migration/migration-service.js';
import { createContractService } from '../../../src/core/engineering/contracts/contracts-service.js';
import { createReleaseService } from '../../../src/core/engineering/release/release-service.js';
import { createDeploymentService } from '../../../src/core/engineering/deployment/deployment-service.js';
import { createRuntimeVerificationService } from '../../../src/core/engineering/runtime/runtime-service.js';
import { createRollbackService } from '../../../src/core/engineering/rollback/rollback-service.js';
import { createAgentService } from '../../../src/core/engineering/agents/agents-service.js';
import { createLearningService } from '../../../src/core/engineering/learning/learning-service.js';

test('generation - validates and creates code artifacts', () => {
  const svc = createCodeGenerationService();
  const req = svc.validateRequest({ specification: 'Create a validation function', targetFilePath: 'src/validate.ts', language: 'TypeScript' });
  assert.ok(req.ok);
  const validation = svc.validateGeneratedCode('const x = 1;');
  assert.ok(validation.ok && validation.value!.valid);
  const forbidden = svc.detectForbiddenConstructs('eval("danger")');
  assert.ok(forbidden.ok && forbidden.value!.length > 0);
  const artifact = svc.createArtifact({ specification: 'test', targetFilePath: '/test.ts', language: 'ts' } as unknown as Parameters<typeof svc.createArtifact>[0], 'code', 'provider-x');
  assert.ok(artifact.ok && artifact.value!.generationId.startsWith('eng-gen-'));
});

test('patch - creates and validates patches', () => {
  const svc = createPatchService();
  const patch = svc.createPatch([{ filePath: 'src/main.ts', operation: 'modify', newContent: '// updated' }], 'snap-1');
  assert.ok(patch.ok);
  const valid = svc.validatePatch(patch.value!, ['src/main.ts']);
  assert.ok(valid.ok && valid.value!.valid);
  const risk = svc.calculateRisk(patch.value!);
  assert.ok(risk.ok);
});

test('testing - plans and validates tests', () => {
  const svc = createTestGenerationService();
  const plan = svc.planTests([{ filePath: 'src/add.ts', exportedSymbols: ['add'], behaviors: ['adds numbers'], invariants: [] }]);
  assert.ok(plan.ok && plan.value!.targets.length === 1);
  const qual = svc.validateTestQuality('assert.strictEqual(add(1,2), 3);', 1);
  assert.ok(qual.ok && qual.value!.meaningful);
  const bad = svc.validateTestQuality('assert.ok(true)', 1);
  assert.ok(bad.ok && !bad.value!.meaningful);
});

test('build - creates build results', () => {
  const svc = createBuildService();
  const result = svc.createBuildResult(true, 'clean', true, true, true, [], [], 5000);
  assert.ok(result.ok && result.value!.success && result.value!.durationMs === 5000);
  const cat = svc.categorizeErrors(['TS2322: Type error', 'eslint: lint error']);
  assert.ok(cat.ok && cat.value!.typeErrors.length === 1 && cat.value!.linter.length === 1);
});

test('debugging - manages debugging sessions', () => {
  const svc = createDebuggingService();
  const session = svc.createSession('compiler', 'TS2322: Type mismatch');
  assert.ok(session.ok);
  const withHyp = svc.addHypothesis(session.value!, { description: 'Wrong type', evidence: ['Line 42'], confidence: 0.8, fixStrategy: 'Change type' });
  assert.ok(withHyp.ok && withHyp.value!.hypotheses.length === 1);
  const sel = svc.selectHypothesis(withHyp.value!, 0);
  assert.ok(sel.ok);
  const rec = svc.recordAttempt(sel.value!, true, 'Fixed');
  assert.ok(rec.ok && rec.value!.resolved);
});

test('review - conducts code reviews', () => {
  const svc = createReviewService();
  const review = svc.createReview([{ findingId: 'f1', category: 'complexity', severity: 'high', description: 'Complex function', filePath: 'src/main.ts', recommendation: 'Split', confidence: 0.9 }], 'Found issues', 'reviewer');
  assert.ok(review.ok && review.value!.findings.length === 1);
});

test('security - conducts security reviews', () => {
  const svc = createSecurityService();
  const clean = svc.createReview([], 'bot');
  assert.ok(clean.ok && clean.value!.passed);
  const critical = svc.createReview([{ findingId: 's1', control: 'input_validation', severity: 'critical', description: 'SQLI', recommendation: 'Fix', exploitability: 0.9 }], 'bot');
  assert.ok(critical.ok && !critical.value!.passed);
});

test('supply-chain - manages dependencies', () => {
  const svc = createSupplyChainService();
  const prop = svc.createProposal('add', { name: 'lodash', version: '4.17.21', source: 'npm', isDirect: true, vulnerabilities: [], risk: 'low' }, 'Need utils');
  assert.ok(prop.ok && prop.value!.requiresApproval);
  const val = svc.validateProposal(prop.value!);
  assert.ok(val.ok);
});

test('migration - plans schema changes', () => {
  const svc = createMigrationService();
  const plan = svc.planMigration([{ changeId: 'c1', type: 'add_column', target: 'users.email', description: 'Add column', backwardCompatible: true, destructive: false, requiresApproval: false, rollbackStrategy: 'drop' }]);
  assert.ok(plan.ok && !plan.value!.requiresApproval);
  const destructive = svc.planMigration([{ changeId: 'c2', type: 'drop_table', target: 'old_users', description: 'Drop', backwardCompatible: false, destructive: true, requiresApproval: true, rollbackStrategy: 'restore' }]);
  assert.ok(destructive.ok && destructive.value!.requiresApproval && !destructive.value!.rollbackAvailable);
});

test('contracts - detects breaking changes', () => {
  const svc = createContractService();
  const breaking = svc.detectBreakingChanges([{ contractId: 'c1', type: 'api', change: 'Remove endpoint', breaking: true }]);
  assert.ok(breaking.ok && breaking.value!.length === 1);
  const safe = svc.detectBreakingChanges([{ contractId: 'c2', type: 'api', change: 'Add endpoint', breaking: false }]);
  assert.ok(safe.ok && safe.value!.length === 0);
});

test('release - manages release candidates', () => {
  const svc = createReleaseService();
  const cand = svc.createCandidate('1.0.0', 'snap-abc', 'chk-xyz', 'Initial');
  assert.ok(cand.ok && cand.value!.version === '1.0.0');
  const gate = svc.evaluateGate(cand.value!);
  assert.ok(gate.ok && gate.value === 'passed');
  const approved = svc.approveCandidate(cand.value!);
  assert.ok(approved.ok && approved.value!.approved);
});

test('deployment - plans deployments', () => {
  const svc = createDeploymentService();
  const plan = svc.planDeployment('staging', 'rolling', 'rel-1');
  assert.ok(plan.ok && plan.value!.target === 'staging');
  const prod = svc.planDeployment('production', 'blue_green', 'rel-1');
  assert.ok(prod.ok && prod.value!.requiresApproval);
  const bad = svc.planDeployment('production', 'recreate', 'rel-1');
  assert.ok(!bad.ok);
});

test('runtime - verifies deployments', () => {
  const svc = createRuntimeVerificationService();
  const report = svc.createReport('rel-1', 'staging', [{ checkId: 'h1', type: 'health', name: 'hc', passed: true, durationMs: 100 }]);
  assert.ok(report.ok && report.value!.allPassed);
  const canary = svc.evaluateCanary(report.value!);
  assert.ok(canary.ok && canary.value === 'continue');
});

test('rollback - plans rollbacks', () => {
  const svc = createRollbackService();
  const plan = svc.planRollback('deploy-1', 'switch-traffic', false);
  assert.ok(plan.ok && plan.value!.autoRemediate);
  const irr = svc.planRollback('deploy-2', 'restore', true);
  assert.ok(irr.ok && !irr.value!.autoRemediate);
});

test('agents - creates and delegates', () => {
  const svc = createAgentService();
  const coord = svc.createAgent('coordinator', ['orchestrate']);
  assert.ok(coord.ok && coord.value!.role === 'coordinator');
  const impl = svc.createAgent('implementer', ['write']);
  assert.ok(impl.ok);
  const del = svc.delegateTask(coord.value!, impl.value!, 'task-1', 'Implement');
  assert.ok(del.ok);
  const perm = svc.checkPermission(impl.value!, 'write');
  assert.ok(perm.ok && perm.value);
});

test('learning - records outcomes and proposals', () => {
  const svc = createLearningService();
  const outcome = svc.recordOutcome({
    taskId: 't1', firstPassBuildSuccess: true, firstPassTestSuccess: true,
    repairCycleCount: 0, testCount: 10, testPassed: 10, testFailed: 0,
    securityFindings: 0, reviewFindings: 1, tokenUsage: 5000, totalDurationMs: 30000,
    patchSuccess: true, rollbackRequired: false,
  });
  assert.ok(outcome.ok);
  const prop = svc.createProposal('prompt', 'Improve prompt', '80% success');
  assert.ok(prop.ok && prop.value!.status === 'proposed');
});
