import { ENGINEERING_SCHEMA_VERSION, type EngineeringMetadata } from '../models.js';

export type AgentRole = 'coordinator' | 'analyst' | 'implementer' | 'tester' | 'security_reviewer' | 'code_reviewer' | 'release_reviewer' | 'operations_verifier';

export type EngineeringAgent = Readonly<{
  schemaVersion: typeof ENGINEERING_SCHEMA_VERSION;
  agentId: string;
  role: AgentRole;
  capabilities: readonly string[];
  permissions: readonly string[];
  workspaceScope: readonly string[];
  maxBudgetTokens: number;
  maxDelegationDepth: number;
  createdAt: string;
  metadata: EngineeringMetadata;
}>;

export type Delegation = Readonly<{
  delegationId: string;
  fromAgentId: string;
  toAgentId: string;
  taskId: string;
  contextProjection: string;
  deadline: string;
  status: 'pending' | 'active' | 'completed' | 'failed' | 'cancelled';
  result?: string;
}>;

export const createAgentId = (id?: string): string =>
  id ?? `eng-agent-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export const createDelegationId = (id?: string): string =>
  id ?? `eng-deleg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
