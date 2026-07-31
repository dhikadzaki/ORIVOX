import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ENGINEERING_SCHEMA_VERSION,
  ENGINEERING_PROJECT_STATUSES,
  ENGINEERING_RUN_STATUSES,
  ENGINEERING_PHASE_STATUSES,
  ENGINEERING_TASK_STATUSES,
  ENGINEERING_ARTIFACT_KINDS,
  CHANGE_RISK_LEVELS,
  isEngineeringProjectStatus,
  isEngineeringRunStatus,
  isEngineeringPhaseStatus,
  isEngineeringTaskStatus,
  isEngineeringMetadata,
  createEngineeringMetadata,
  createEngineeringProjectId,
  createEngineeringRunId,
  createEngineeringArtifactId,
  createArchitectureArtifactRef,
  createRepositorySnapshotRef,
} from '../../../src/core/engineering/models.js';

test('engineering models - defines constants', () => {
  assert.strictEqual(ENGINEERING_SCHEMA_VERSION, '1.0');
  assert.ok(ENGINEERING_PROJECT_STATUSES.includes('draft'));
  assert.ok(ENGINEERING_RUN_STATUSES.includes('pending'));
  assert.ok(ENGINEERING_PHASE_STATUSES.includes('not_started'));
  assert.ok(ENGINEERING_TASK_STATUSES.includes('not_started'));
  assert.ok(ENGINEERING_ARTIFACT_KINDS.includes('engineering_project'));
  assert.ok(CHANGE_RISK_LEVELS.includes('E0_observe'));
});

test('engineering models - isEngineeringProjectStatus', () => {
  assert.ok(isEngineeringProjectStatus('draft'));
  assert.ok(isEngineeringProjectStatus('completed'));
  assert.ok(!isEngineeringProjectStatus('unknown'));
  assert.ok(!isEngineeringProjectStatus(null));
  assert.ok(!isEngineeringProjectStatus(undefined));
});

test('engineering models - isEngineeringRunStatus', () => {
  assert.ok(isEngineeringRunStatus('pending'));
  assert.ok(isEngineeringRunStatus('verifying'));
  assert.ok(!isEngineeringRunStatus('unknown'));
});

test('engineering models - isEngineeringPhaseStatus', () => {
  assert.ok(isEngineeringPhaseStatus('not_started'));
  assert.ok(isEngineeringPhaseStatus('verified'));
  assert.ok(!isEngineeringPhaseStatus('unknown'));
});

test('engineering models - isEngineeringTaskStatus', () => {
  assert.ok(isEngineeringTaskStatus('not_started'));
  assert.ok(isEngineeringTaskStatus('verified'));
  assert.ok(isEngineeringTaskStatus('not_applicable'));
  assert.ok(!isEngineeringTaskStatus('unknown'));
});

test('engineering models - isEngineeringMetadata', () => {
  assert.ok(isEngineeringMetadata({}));
  assert.ok(isEngineeringMetadata({ key: 'value', num: 42, flag: true }));
  assert.ok(!isEngineeringMetadata({ key: undefined }));
  assert.ok(!isEngineeringMetadata('not-object'));
  assert.ok(!isEngineeringMetadata(null));
});

test('engineering models - createEngineeringMetadata', () => {
  const meta = createEngineeringMetadata({ source: 'test', count: 5 });
  assert.deepStrictEqual(meta, Object.freeze({ source: 'test', count: 5 }));
  assert.ok(Object.isFrozen(meta));
});

test('engineering models - createEngineeringProjectId', () => {
  const id1 = createEngineeringProjectId();
  const id2 = createEngineeringProjectId();
  assert.ok(id1.startsWith('eng-project-'));
  assert.ok(id2.startsWith('eng-project-'));
  assert.notStrictEqual(id1, id2);

  const fixed = createEngineeringProjectId('my-fixed-id');
  assert.strictEqual(fixed, 'my-fixed-id');
});

test('engineering models - createEngineeringRunId', () => {
  const id = createEngineeringRunId();
  assert.ok(id.startsWith('eng-run-'));

  const fixed = createEngineeringRunId('fixed-run');
  assert.strictEqual(fixed, 'fixed-run');
});

test('engineering models - createEngineeringArtifactId', () => {
  const id = createEngineeringArtifactId();
  assert.ok(id.startsWith('eng-artifact-'));

  const fixed = createEngineeringArtifactId('fixed-artifact');
  assert.strictEqual(fixed, 'fixed-artifact');
});

test('engineering models - createArchitectureArtifactRef', () => {
  const ref = createArchitectureArtifactRef({
    projectId: 'proj-1',
    artifactId: 'art-1',
    artifactType: 'blueprint',
    version: 1,
  });
  assert.strictEqual(ref.projectId, 'proj-1');
  assert.strictEqual(ref.artifactId, 'art-1');
  assert.ok(Object.isFrozen(ref));
});

test('engineering models - createRepositorySnapshotRef', () => {
  const ref = createRepositorySnapshotRef({
    branch: 'main',
    commitHash: 'abc123',
    snapshotId: 'snap-1',
    checksum: 'sha256-checksum',
    timestamp: '2026-07-30T00:00:00.000Z',
  });
  assert.strictEqual(ref.branch, 'main');
  assert.strictEqual(ref.commitHash, 'abc123');
  assert.ok(Object.isFrozen(ref));
});
