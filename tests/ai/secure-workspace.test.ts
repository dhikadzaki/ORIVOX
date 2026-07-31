import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  createSecureAgentWorkspacePolicy,
  createSecureWorkspaceMetadata,
  createSecureWorkspaceService,
  fingerprintSecureWorkspaceArtifact,
  validateSecureAgentWorkspacePolicy,
  type SecureWorkspaceArtifactRequest,
  type SecureWorkspaceChangeRef,
} from '../../src/ai/index.js';

const T0 = '2026-01-01T00:00:00.000Z';
const T1 = '2026-01-01T00:01:00.000Z';
const ROOT = '/tmp/orivox-secure-workspace';

const policy = createSecureAgentWorkspacePolicy({
  policyId: 'secure.agent.workspace.policy.test',
  paths: {
    workspaceRoot: ROOT,
    allowedPathPrefixes: ['src', 'docs', 'artifacts'],
    deniedPathSegments: ['.git', 'node_modules'],
    knownSymlinks: [{ linkPath: 'src/escape', targetPath: '/etc' }],
  },
  commands: {
    allowedExecutables: ['npm', 'node'],
    timeoutMs: 5_000,
  },
  network: {
    allowedTargets: [{ protocol: 'https', host: 'api.example.com', port: 443, pathPrefix: '/v1' }],
  },
  metadata: createSecureWorkspaceMetadata({ test: true }),
});

const artifactRequest = (overrides: Partial<SecureWorkspaceArtifactRequest> = {}): SecureWorkspaceArtifactRequest => ({
  artifactId: 'artifact.report.001',
  sourceRequestId: 'command.build.001',
  fileName: 'report.json',
  mimeType: 'application/json',
  byteLength: 512,
  timestamp: T0,
  metadata: createSecureWorkspaceMetadata({ source: 'test' }),
  ...overrides,
});

describe('Secure Agent Workspace', () => {
  it('validates policy and blocks traversal, denied segments, and symlink escape', () => {
    const service = createSecureWorkspaceService(policy);
    assert.equal(validateSecureAgentWorkspacePolicy(policy).valid, true);

    const allowed = service.evaluatePath({
      requestId: 'path.allowed.001',
      operation: 'filesystem.read',
      requestedPath: 'src/index.ts',
      timestamp: T0,
      metadata: createSecureWorkspaceMetadata(),
    });
    assert.equal(allowed.allowed, true);
    assert.equal(allowed.relativePath, 'src/index.ts');
    assert.equal(allowed.requiresApproval, false);

    const traversal = service.evaluatePath({
      requestId: 'path.denied.traversal',
      operation: 'filesystem.read',
      requestedPath: '../secret.txt',
      timestamp: T0,
      metadata: createSecureWorkspaceMetadata(),
    });
    assert.equal(traversal.allowed, false);
    assert.equal(traversal.errors[0]?.code, 'SECURE_WORKSPACE_PATH_TRAVERSAL');

    const deniedSegment = service.evaluatePath({
      requestId: 'path.denied.segment',
      operation: 'filesystem.read',
      requestedPath: 'src/.git/config',
      timestamp: T0,
      metadata: createSecureWorkspaceMetadata(),
    });
    assert.equal(deniedSegment.allowed, false);
    assert.equal(deniedSegment.errors[0]?.code, 'SECURE_WORKSPACE_PATH_DENIED_SEGMENT');

    const symlink = service.evaluatePath({
      requestId: 'path.denied.symlink',
      operation: 'filesystem.read',
      requestedPath: 'src/escape/passwd',
      timestamp: T0,
      metadata: createSecureWorkspaceMetadata(),
    });
    assert.equal(symlink.allowed, false);
    assert.equal(symlink.errors[0]?.code, 'SECURE_WORKSPACE_SYMLINK_BLOCKED');
  });

  it('creates a structured command contract and denies raw shell execution', () => {
    const service = createSecureWorkspaceService(policy);
    const allowed = service.evaluateCommand({
      requestId: 'command.allowed.001',
      executable: 'npm',
      args: ['run', 'test'],
      cwd: 'src',
      timeoutMs: 5_000,
      timestamp: T0,
      metadata: createSecureWorkspaceMetadata(),
    });
    assert.equal(allowed.allowed, true);
    assert.deepEqual(allowed.contract?.argv, ['npm', 'run', 'test']);
    assert.equal(allowed.contract?.shell, false);
    assert.equal(allowed.requiresApproval, true);

    const rawShell = service.evaluateCommand({
      requestId: 'command.denied.raw',
      executable: 'sh',
      args: ['-c', 'rm -rf .'],
      rawCommand: 'rm -rf .',
      timestamp: T0,
      metadata: createSecureWorkspaceMetadata(),
    });
    assert.equal(rawShell.allowed, false);
    assert.equal(rawShell.errors.some((error) => error.code === 'SECURE_WORKSPACE_RAW_SHELL_DISABLED'), true);

    const shellToken = service.evaluateCommand({
      requestId: 'command.denied.token',
      executable: 'npm',
      args: ['run', 'test; rm -rf .'],
      timestamp: T0,
      metadata: createSecureWorkspaceMetadata(),
    });
    assert.equal(shellToken.allowed, false);
    assert.equal(shellToken.errors[0]?.code, 'SECURE_WORKSPACE_COMMAND_ARG_BLOCKED');
  });

  it('denies network by default and allows only scoped public targets', () => {
    const service = createSecureWorkspaceService(policy);
    const denied = service.evaluateNetwork({
      requestId: 'network.denied.default',
      protocol: 'https',
      host: 'other.example.com',
      port: 443,
      path: '/v1/models',
      method: 'GET',
      timestamp: T0,
      metadata: createSecureWorkspaceMetadata(),
    });
    assert.equal(denied.allowed, false);
    assert.equal(denied.errors[0]?.code, 'SECURE_WORKSPACE_NETWORK_DENIED_BY_DEFAULT');

    const privateTarget = service.evaluateNetwork({
      requestId: 'network.denied.private',
      protocol: 'http',
      host: 'localhost',
      port: 11434,
      path: '/',
      method: 'GET',
      timestamp: T0,
      metadata: createSecureWorkspaceMetadata(),
    });
    assert.equal(privateTarget.allowed, false);
    assert.equal(privateTarget.errors.some((error) => error.code === 'SECURE_WORKSPACE_PRIVATE_NETWORK_DENIED'), true);

    const allowed = service.evaluateNetwork({
      requestId: 'network.allowed.001',
      protocol: 'https',
      host: 'api.example.com',
      port: 443,
      path: '/v1/models',
      method: 'GET',
      timestamp: T0,
      metadata: createSecureWorkspaceMetadata(),
    });
    assert.equal(allowed.allowed, true);
    assert.deepEqual(allowed.normalizedTarget, {
      protocol: 'https',
      host: 'api.example.com',
      port: 443,
      pathPrefix: '/v1/models',
    });
  });

  it('quarantines artifacts before release and prevents fingerprint reuse attacks', () => {
    const service = createSecureWorkspaceService(policy);
    const request = artifactRequest();
    const quarantined = service.quarantineArtifact(request);
    assert.equal(quarantined.ok, true);
    assert.equal(quarantined.value?.status, 'quarantined');
    assert.equal(quarantined.auditEvents[0]?.decision, 'deny');

    assert(quarantined.value);
    const changed = service.releaseArtifact(quarantined.value.artifactId, T1, 'human.reviewer', 'sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa');
    assert.equal(changed.ok, false);
    assert.equal(changed.errors[0]?.code, 'SECURE_WORKSPACE_ARTIFACT_FINGERPRINT_CHANGED');

    const released = service.releaseArtifact(quarantined.value.artifactId, T1, 'human.reviewer', fingerprintSecureWorkspaceArtifact(request));
    assert.equal(released.ok, true);
    assert.equal(released.value?.status, 'released');

    const read = service.getArtifact(quarantined.value.artifactId);
    assert(read);
    (read as { status: string }).status = 'mutated';
    assert.equal(service.getArtifact(quarantined.value.artifactId)?.status, 'released');
  });

  it('captures safe mutation snapshots and plans rollback without applying side effects', () => {
    const service = createSecureWorkspaceService(policy);
    const changes: readonly SecureWorkspaceChangeRef[] = Object.freeze([
      Object.freeze({
        path: 'src/index.ts',
        operation: 'filesystem.write',
        beforeFingerprint: 'sha256:1111111111111111111111111111111111111111111111111111111111111111',
        afterFingerprint: 'sha256:2222222222222222222222222222222222222222222222222222222222222222',
        safeSummary: 'Update entrypoint.',
        metadata: createSecureWorkspaceMetadata(),
      }),
      Object.freeze({
        path: 'docs/generated.md',
        operation: 'filesystem.write',
        afterFingerprint: 'sha256:3333333333333333333333333333333333333333333333333333333333333333',
        safeSummary: 'Create generated documentation.',
        metadata: createSecureWorkspaceMetadata(),
      }),
    ]);

    const snapshot = service.captureSnapshot({
      snapshotId: 'snapshot.001',
      timestamp: T0,
      changes,
      metadata: createSecureWorkspaceMetadata({ executionId: 'execution.001' }),
    });
    assert.equal(snapshot.ok, true);
    assert.equal(snapshot.value?.changes.length, 2);

    const rollback = service.planRollback('snapshot.001', T1);
    assert.equal(rollback.ok, true);
    assert.deepEqual(rollback.value?.entries.map((entry) => entry.rollbackOperation), ['delete_created', 'restore_previous']);
    assert.equal(service.listAuditEvents('snapshot.001').map((event) => event.eventType).join(','), 'secure.workspace.snapshot.captured,secure.workspace.rollback.planned');
  });
});
