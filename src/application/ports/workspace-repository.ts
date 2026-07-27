import {
  Workspace,
  WorkspaceSummary,
} from '../../core/knowledge/workspace.js';

export interface WorkspaceRecoveryResult {
  workspace: Workspace;
  repaired: boolean;
  backupPath?: string;
}

export interface WorkspaceRepository {
  exists(): Promise<boolean>;
  load(): Promise<Workspace | null>;
  save(workspace: Workspace): Promise<void>;
  initialize(name: string): Promise<Workspace>;
  summarize(): Promise<WorkspaceSummary>;
  recover?(name: string): Promise<WorkspaceRecoveryResult>;
}
