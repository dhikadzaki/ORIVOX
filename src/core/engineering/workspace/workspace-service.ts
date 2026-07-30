import { ENGINEERING_SCHEMA_VERSION, createEngineeringMetadata } from '../models.js';
import { type EngineeringWorkspace, type WorkspacePathScope, type WorkspaceCommandAllowlist, type WorkspaceEnvironmentAllowlist, type WorkspaceNetworkPolicy, type WorkspaceProtectedFile, type WorkspaceProvisionInput, type WorkspaceSnapshot, createWorkspaceId } from './workspace-models.js';
import type { EngineeringResult } from '../errors.js';
import { createEngineeringResult, createEngineeringErrorResult, createEngineeringError, type EngineeringWarning } from '../errors.js';

export type WorkspaceService = Readonly<{
  provisionWorkspace(input: WorkspaceProvisionInput): EngineeringResult<EngineeringWorkspace>;
  checkWorkspaceHealth(workspace: EngineeringWorkspace): EngineeringResult<EngineeringWorkspace>;
  verifyPathAccess(workspace: EngineeringWorkspace, path: string): EngineeringResult<boolean>;
  verifyCommandAllowed(workspace: EngineeringWorkspace, command: string): EngineeringResult<boolean>;
  createSnapshot(workspace: EngineeringWorkspace): EngineeringResult<EngineeringWorkspace>;
  expireWorkspace(workspace: EngineeringWorkspace): EngineeringResult<EngineeringWorkspace>;
}>;

export const createWorkspaceService = (): WorkspaceService => {
  const provisionWorkspace = (input: WorkspaceProvisionInput): EngineeringResult<EngineeringWorkspace> => {
    const timestamp = input.timestamp ?? new Date().toISOString();
    const warnings: EngineeringWarning[] = [];

    if (!input.runId) {
      return createEngineeringErrorResult(
        createEngineeringError('ENGINEERING_RUN_NOT_FOUND', 'Run ID is required for workspace provisioning', undefined, 'WorkspaceService'),
      );
    }

    if (!input.basePath) {
      return createEngineeringErrorResult(
        createEngineeringError('WORKSPACE_PREPARATION_FAILED', 'Base path is required', undefined, 'WorkspaceService'),
      );
    }

    const pathScope: WorkspacePathScope = Object.freeze({
      allowedPaths: input.allowedPaths ? Object.freeze([...input.allowedPaths]) : Object.freeze([input.basePath]),
      deniedPaths: input.deniedPaths ? Object.freeze([...input.deniedPaths]) : Object.freeze([]),
      maxFileSize: input.maxFileSize ?? 10485760,
      maxFiles: input.maxFiles ?? 1000,
    });

    const commandAllowlist: WorkspaceCommandAllowlist = Object.freeze({
      allowedCommands: input.allowedCommands
        ? Object.freeze([...input.allowedCommands])
        : Object.freeze(['npm', 'node', 'git', 'tsc', 'eslint', 'npx', 'cat', 'ls', 'cp', 'mv', 'rm', 'mkdir']),
      deniedCommands: input.deniedCommands ? Object.freeze([...input.deniedCommands]) : Object.freeze([]),
      allowedArgs: Object.freeze({}),
    });

    const environmentAllowlist: WorkspaceEnvironmentAllowlist = Object.freeze({
      allowedVars: input.allowedEnvVars
        ? Object.freeze([...input.allowedEnvVars])
        : Object.freeze(['PATH', 'HOME', 'NODE_ENV', 'NODE_PATH', 'SHELL', 'USER']),
      deniedVars: Object.freeze(['TOKEN', 'SECRET', 'KEY', 'PASSWORD', 'CREDENTIAL']),
    });

    const networkPolicy: WorkspaceNetworkPolicy = Object.freeze({
      allowNetwork: input.allowNetwork ?? false,
      allowedHosts: input.allowNetwork ? Object.freeze(['localhost', '127.0.0.1', 'registry.npmjs.org']) : Object.freeze([]),
      allowedProtocols: input.allowNetwork ? Object.freeze(['https']) : Object.freeze([]),
      allowedMethods: input.allowNetwork ? Object.freeze(['GET']) : Object.freeze([]),
    });

    const protectedFiles: readonly WorkspaceProtectedFile[] = input.protectedFilePatterns
      ? Object.freeze(input.protectedFilePatterns.map(p => Object.freeze({ ...p })))
      : Object.freeze([
        Object.freeze({ pattern: '.env*', reason: 'Environment files may contain secrets', readonly: true }),
        Object.freeze({ pattern: '*.key', reason: 'Key files', readonly: true }),
        Object.freeze({ pattern: 'node_modules/**', reason: 'Dependencies should not be modified', readonly: true }),
        Object.freeze({ pattern: '.git/**', reason: 'Git internals should not be modified', readonly: true }),
        Object.freeze({ pattern: 'dist/**', reason: 'Build outputs should not be modified directly', readonly: true }),
      ]);

    const expirationMinutes = input.expirationMinutes ?? 60;
    const expiredAt = new Date(Date.now() + expirationMinutes * 60 * 1000).toISOString();

    const workspace: EngineeringWorkspace = Object.freeze({
      schemaVersion: ENGINEERING_SCHEMA_VERSION,
      workspaceId: createWorkspaceId(),
      runId: input.runId,
      status: 'ready',
      pathScope,
      commandAllowlist,
      environmentAllowlist,
      networkPolicy,
      protectedFiles,
      basePath: input.basePath,
      generatedArtifactDir: `${input.basePath}/.orivox/engineering/artifacts`,
      createdAt: timestamp,
      updatedAt: timestamp,
      expiredAt,
      metadata: input.metadata ? createEngineeringMetadata(input.metadata as Record<string, string | number | boolean | null>) : createEngineeringMetadata(),
    });

    return createEngineeringResult(workspace, warnings);
  };

  const checkWorkspaceHealth = (workspace: EngineeringWorkspace): EngineeringResult<EngineeringWorkspace> => {
    const now = Date.now();
    if (workspace.expiredAt && new Date(workspace.expiredAt).getTime() < now) {
      return createEngineeringErrorResult(
        createEngineeringError('WORKSPACE_PREPARATION_FAILED', 'Workspace has expired', undefined, 'WorkspaceService'),
      );
    }
    return createEngineeringResult(workspace);
  };

  const verifyPathAccess = (workspace: EngineeringWorkspace, path: string): EngineeringResult<boolean> => {
    const denied = workspace.pathScope.deniedPaths.some(d => path.startsWith(d));
    if (denied) return createEngineeringResult(false);

    const allowed = workspace.pathScope.allowedPaths.some(a => path.startsWith(a));
    return createEngineeringResult(allowed);
  };

  const verifyCommandAllowed = (workspace: EngineeringWorkspace, command: string): EngineeringResult<boolean> => {
    const cmdName = command.split(' ')[0];
    const denied = workspace.commandAllowlist.deniedCommands.some(d => cmdName === d);
    if (denied) return createEngineeringResult(false);

    const allowed = workspace.commandAllowlist.allowedCommands.some(a => cmdName === a);
    return createEngineeringResult(allowed);
  };

  const createSnapshot = (workspace: EngineeringWorkspace): EngineeringResult<EngineeringWorkspace> => {
    const snapshot: WorkspaceSnapshot = Object.freeze({
      branch: 'current',
      commitHash: 'pending',
      checksum: `ws-snap-${Date.now()}`,
      fileCount: 0,
      totalSizeBytes: 0,
      createdAt: new Date().toISOString(),
    });

    const updated: EngineeringWorkspace = Object.freeze({
      ...workspace,
      snapshot,
      updatedAt: new Date().toISOString(),
    });

    return createEngineeringResult(updated);
  };

  const expireWorkspace = (workspace: EngineeringWorkspace): EngineeringResult<EngineeringWorkspace> => {
    const updated: EngineeringWorkspace = Object.freeze({
      ...workspace,
      status: 'expired',
      expiredAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    return createEngineeringResult(updated);
  };

  return Object.freeze({
    provisionWorkspace,
    checkWorkspaceHealth,
    verifyPathAccess,
    verifyCommandAllowed,
    createSnapshot,
    expireWorkspace,
  });
};
