import assert from 'node:assert/strict';
import test from 'node:test';
import { createWorkspaceService } from '../../../src/core/engineering/workspace/workspace-service.js';

test('workspace service - provisions a workspace', () => {
  const service = createWorkspaceService();
  const result = service.provisionWorkspace({
    runId: 'eng-run-1',
    basePath: '/home/user/project',
  });

  assert.ok(result.ok);
  assert.ok(result.value);
  assert.strictEqual(result.value.status, 'ready');
  assert.ok(result.value.workspaceId.startsWith('eng-ws-'));
  assert.ok(result.value.protectedFiles.length > 0);
});

test('workspace service - rejects missing run ID', () => {
  const service = createWorkspaceService();
  const result = service.provisionWorkspace({
    runId: '',
    basePath: '/home/user/project',
  });
  assert.ok(!result.ok);
});

test('workspace service - rejects missing base path', () => {
  const service = createWorkspaceService();
  const result = service.provisionWorkspace({
    runId: 'eng-run-1',
    basePath: '',
  });
  assert.ok(!result.ok);
});

test('workspace service - provisions with custom config', () => {
  const service = createWorkspaceService();
  const result = service.provisionWorkspace({
    runId: 'eng-run-2',
    basePath: '/custom/path',
    allowedPaths: ['/custom/path/src', '/custom/path/tests'],
    deniedPaths: ['/custom/path/node_modules'],
    allowedCommands: ['npm', 'node'],
    allowNetwork: true,
    maxFileSize: 512000,
    maxFiles: 50,
    expirationMinutes: 30,
  });

  assert.ok(result.ok);
  assert.ok(result.value);
  assert.strictEqual(result.value.pathScope.allowedPaths.length, 2);
  assert.strictEqual(result.value.pathScope.deniedPaths.length, 1);
  assert.strictEqual(result.value.commandAllowlist.allowedCommands.length, 2);
  assert.strictEqual(result.value.networkPolicy.allowNetwork, true);
  assert.strictEqual(result.value.pathScope.maxFileSize, 512000);
  assert.strictEqual(result.value.pathScope.maxFiles, 50);
});

test('workspace service - checkWorkspaceHealth for valid workspace', () => {
  const service = createWorkspaceService();
  const provision = service.provisionWorkspace({
    runId: 'eng-run-3',
    basePath: '/test',
  });
  assert.ok(provision.value);

  const health = service.checkWorkspaceHealth(provision.value);
  assert.ok(health.ok);
});

test('workspace service - verifyPathAccess allows permitted paths', () => {
  const service = createWorkspaceService();
  const provision = service.provisionWorkspace({
    runId: 'eng-run-4',
    basePath: '/project',
  });
  assert.ok(provision.value);

  const allowed = service.verifyPathAccess(provision.value, '/project/src/main.ts');
  assert.ok(allowed.ok);
  assert.strictEqual(allowed.value, true);
});

test('workspace service - verifyPathAccess denies excluded paths', () => {
  const service = createWorkspaceService();
  const provision = service.provisionWorkspace({
    runId: 'eng-run-5',
    basePath: '/project',
    deniedPaths: ['/project/secrets'],
  });
  assert.ok(provision.value);

  const denied = service.verifyPathAccess(provision.value, '/project/secrets/key.pem');
  assert.ok(denied.ok);
  assert.strictEqual(denied.value, false);
});

test('workspace service - verifyCommandAllowed allows whitelisted commands', () => {
  const service = createWorkspaceService();
  const provision = service.provisionWorkspace({
    runId: 'eng-run-6',
    basePath: '/project',
    allowedCommands: ['npm', 'node'],
  });
  assert.ok(provision.value);

  const allowed = service.verifyCommandAllowed(provision.value, 'npm run build');
  assert.ok(allowed.ok);
  assert.strictEqual(allowed.value, true);
});

test('workspace service - verifyCommandAllowed denies unknown commands', () => {
  const service = createWorkspaceService();
  const provision = service.provisionWorkspace({
    runId: 'eng-run-7',
    basePath: '/project',
    allowedCommands: ['npm'],
  });
  assert.ok(provision.value);

  const denied = service.verifyCommandAllowed(provision.value, 'rm -rf /');
  assert.ok(denied.ok);
  assert.strictEqual(denied.value, false);
});

test('workspace service - creates snapshot', () => {
  const service = createWorkspaceService();
  const provision = service.provisionWorkspace({
    runId: 'eng-run-8',
    basePath: '/project',
  });
  assert.ok(provision.value);

  const snapshotted = service.createSnapshot(provision.value);
  assert.ok(snapshotted.ok);
  assert.ok(snapshotted.value!.snapshot);
  assert.ok(snapshotted.value!.snapshot!.checksum.startsWith('ws-snap-'));
});

test('workspace service - expires workspace', () => {
  const service = createWorkspaceService();
  const provision = service.provisionWorkspace({
    runId: 'eng-run-9',
    basePath: '/project',
  });
  assert.ok(provision.value);

  const expired = service.expireWorkspace(provision.value);
  assert.ok(expired.ok);
  assert.strictEqual(expired.value!.status, 'expired');
});
