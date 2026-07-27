export interface WorkspaceProviderRetryPolicy {
  maxAttempts: number;
  baseDelayMs: number;
}

export interface WorkspaceProviderConfig {
  name: string;
  model?: string;
  endpoint?: string;
  timeoutMs?: number;
  retry?: WorkspaceProviderRetryPolicy;
  credentialEnv?: string;
}

export interface Workspace {
  name: string;
  version: string;
  path: string;
  initialized: boolean;
  createdAt: string;
  updatedAt: string;
  provider?: WorkspaceProviderConfig;
}

export interface WorkspaceSummary {
  initialized: boolean;
  path: string;
  name: string | null;
  exists: boolean;
}

export class WorkspaceError extends Error {
  readonly code: 'ALREADY_INITIALIZED' | 'NOT_INITIALIZED' | 'INVALID' | 'IO';

  constructor(
    message: string,
    code: 'ALREADY_INITIALIZED' | 'NOT_INITIALIZED' | 'INVALID' | 'IO',
    options?: ErrorOptions
  ) {
    super(message, options);
    this.name = 'WorkspaceError';
    this.code = code;
  }
}
