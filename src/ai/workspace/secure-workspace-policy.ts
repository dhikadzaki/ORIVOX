import path from 'node:path';

import {
  SECURE_AGENT_WORKSPACE_SCHEMA_VERSION,
  createSecureWorkspaceMetadata,
  type SecureAgentWorkspacePolicy,
  type SecureWorkspaceCommandPolicy,
  type SecureWorkspaceLimits,
  type SecureWorkspaceNetworkPolicy,
  type SecureWorkspacePathPolicy,
} from './secure-workspace-models.js';

export const DEFAULT_SECURE_WORKSPACE_LIMITS: SecureWorkspaceLimits = Object.freeze({
  maxPathBytes: 4096,
  maxCommandArgs: 64,
  maxCommandArgBytes: 4096,
  maxArtifactBytes: 32 * 1024 * 1024,
  maxSnapshotEntries: 200,
  maxRollbackEntries: 200,
  timeoutMs: 30_000,
});

export const DEFAULT_SECURE_WORKSPACE_PATH_POLICY: SecureWorkspacePathPolicy = Object.freeze({
  workspaceRoot: path.resolve('/workspace'),
  allowedPathPrefixes: Object.freeze(['.']),
  deniedPathSegments: Object.freeze(['.git', 'node_modules', '.orivox-secrets']),
  knownSymlinks: Object.freeze([]),
  followSymlinks: false,
});

export const DEFAULT_SECURE_WORKSPACE_COMMAND_POLICY: SecureWorkspaceCommandPolicy = Object.freeze({
  allowRawShell: false,
  allowedExecutables: Object.freeze(['node', 'npm']),
  blockedArgTokens: Object.freeze(['\0', ';', '&&', '||', '|', '>', '<', '$(', '`']),
  timeoutMs: 10_000,
});

export const DEFAULT_SECURE_WORKSPACE_NETWORK_POLICY: SecureWorkspaceNetworkPolicy = Object.freeze({
  defaultAccess: 'deny',
  allowedTargets: Object.freeze([]),
  allowPrivateNetwork: false,
});

export const DEFAULT_SECURE_AGENT_WORKSPACE_POLICY: SecureAgentWorkspacePolicy = Object.freeze({
  schemaVersion: SECURE_AGENT_WORKSPACE_SCHEMA_VERSION,
  policyId: 'secure.agent.workspace.policy.default',
  paths: DEFAULT_SECURE_WORKSPACE_PATH_POLICY,
  commands: DEFAULT_SECURE_WORKSPACE_COMMAND_POLICY,
  network: DEFAULT_SECURE_WORKSPACE_NETWORK_POLICY,
  limits: DEFAULT_SECURE_WORKSPACE_LIMITS,
  metadata: createSecureWorkspaceMetadata({ builtIn: true }),
});

export type SecureAgentWorkspacePolicyOverrides = Partial<Omit<SecureAgentWorkspacePolicy, 'paths' | 'commands' | 'network' | 'limits' | 'metadata'>> & {
  paths?: Partial<SecureWorkspacePathPolicy>;
  commands?: Partial<SecureWorkspaceCommandPolicy>;
  network?: Partial<SecureWorkspaceNetworkPolicy>;
  limits?: Partial<SecureWorkspaceLimits>;
  metadata?: SecureAgentWorkspacePolicy['metadata'];
};

export const createSecureAgentWorkspacePolicy = (
  overrides: SecureAgentWorkspacePolicyOverrides = Object.freeze({}),
): SecureAgentWorkspacePolicy => {
  const base = DEFAULT_SECURE_AGENT_WORKSPACE_POLICY;
  const pathOverrides: Partial<SecureWorkspacePathPolicy> = overrides.paths ?? {};
  const commandOverrides: Partial<SecureWorkspaceCommandPolicy> = overrides.commands ?? {};
  const networkOverrides: Partial<SecureWorkspaceNetworkPolicy> = overrides.network ?? {};
  const limitOverrides: Partial<SecureWorkspaceLimits> = overrides.limits ?? {};
  const paths = Object.freeze({
    ...base.paths,
    ...pathOverrides,
    workspaceRoot: path.resolve(pathOverrides.workspaceRoot ?? base.paths.workspaceRoot),
    allowedPathPrefixes: Object.freeze([...(pathOverrides.allowedPathPrefixes ?? base.paths.allowedPathPrefixes)]),
    deniedPathSegments: Object.freeze([...(pathOverrides.deniedPathSegments ?? base.paths.deniedPathSegments)]),
    knownSymlinks: Object.freeze([...(pathOverrides.knownSymlinks ?? base.paths.knownSymlinks)].map((symlink) => Object.freeze({ ...symlink }))),
    followSymlinks: pathOverrides.followSymlinks ?? base.paths.followSymlinks,
  });
  const commands = Object.freeze({
    ...base.commands,
    ...commandOverrides,
    allowRawShell: false as const,
    allowedExecutables: Object.freeze([...(commandOverrides.allowedExecutables ?? base.commands.allowedExecutables)]),
    blockedArgTokens: Object.freeze([...(commandOverrides.blockedArgTokens ?? base.commands.blockedArgTokens)]),
  });
  const network = Object.freeze({
    ...base.network,
    ...networkOverrides,
    defaultAccess: 'deny' as const,
    allowedTargets: Object.freeze([...(networkOverrides.allowedTargets ?? base.network.allowedTargets)].map((target) => Object.freeze({ ...target, host: target.host.toLowerCase() }))),
  });
  const limits = Object.freeze({ ...base.limits, ...limitOverrides });

  return Object.freeze({
    schemaVersion: overrides.schemaVersion ?? base.schemaVersion,
    policyId: overrides.policyId ?? base.policyId,
    paths,
    commands,
    network,
    limits,
    metadata: createSecureWorkspaceMetadata(overrides.metadata ?? base.metadata),
  });
};
