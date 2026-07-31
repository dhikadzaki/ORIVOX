import type { EngineeringMetadata, EngineeringRunId } from '../models.js';
import { ENGINEERING_SCHEMA_VERSION } from '../models.js';

export type WorkspaceStatus =
  | 'pending'
  | 'preparing'
  | 'ready'
  | 'active'
  | 'expired'
  | 'failed';

export const WORKSPACE_STATUSES = Object.freeze([
  'pending', 'preparing', 'ready', 'active', 'expired', 'failed',
] as const satisfies readonly WorkspaceStatus[]);

export type WorkspacePathScope = Readonly<{
  allowedPaths: readonly string[];
  deniedPaths: readonly string[];
  maxFileSize: number;
  maxFiles: number;
}>;

export type WorkspaceCommandAllowlist = Readonly<{
  allowedCommands: readonly string[];
  deniedCommands: readonly string[];
  allowedArgs: Readonly<Record<string, readonly string[]>>;
}>;

export type WorkspaceEnvironmentAllowlist = Readonly<{
  allowedVars: readonly string[];
  deniedVars: readonly string[];
}>;

export type WorkspaceNetworkPolicy = Readonly<{
  allowNetwork: boolean;
  allowedHosts?: readonly string[];
  allowedProtocols?: readonly string[];
  allowedMethods?: readonly string[];
}>;

export type WorkspaceProtectedFile = Readonly<{
  pattern: string;
  reason: string;
  readonly: boolean;
}>;

export type WorkspaceSnapshot = Readonly<{
  branch: string;
  commitHash: string;
  checksum: string;
  fileCount: number;
  totalSizeBytes: number;
  createdAt: string;
}>;

export type EngineeringWorkspace = Readonly<{
  schemaVersion: typeof ENGINEERING_SCHEMA_VERSION;
  workspaceId: string;
  runId: EngineeringRunId;
  status: WorkspaceStatus;
  pathScope: WorkspacePathScope;
  commandAllowlist: WorkspaceCommandAllowlist;
  environmentAllowlist: WorkspaceEnvironmentAllowlist;
  networkPolicy: WorkspaceNetworkPolicy;
  protectedFiles: readonly WorkspaceProtectedFile[];
  snapshot?: WorkspaceSnapshot;
  basePath: string;
  generatedArtifactDir: string;
  createdAt: string;
  updatedAt: string;
  expiredAt?: string;
  metadata: EngineeringMetadata;
}>;

export type WorkspaceProvisionInput = Readonly<{
  runId: EngineeringRunId;
  basePath: string;
  allowedPaths?: readonly string[];
  deniedPaths?: readonly string[];
  allowedCommands?: readonly string[];
  deniedCommands?: readonly string[];
  allowedEnvVars?: readonly string[];
  allowNetwork?: boolean;
  protectedFilePatterns?: readonly { pattern: string; reason: string; readonly: boolean }[];
  maxFileSize?: number;
  maxFiles?: number;
  expirationMinutes?: number;
  metadata?: Record<string, string | number | boolean | null>;
  timestamp?: string;
}>;

export const createWorkspaceId = (id?: string): string =>
  id ?? `eng-ws-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
