import {
  AGENT_ROLES,
  MULTI_AGENT_SCHEMA_VERSION,
  createAgentMetadata,
  type AgentMetadata,
  type AgentRole,
} from './agent-coordination-models.js';

export type AgentCoordinationPolicy = Readonly<{
  schemaVersion: typeof MULTI_AGENT_SCHEMA_VERSION;
  policyId: string;
  allowedRoles: readonly AgentRole[];
  requireDistinctResponsibility: true;
  requireLeastPrivilege: true;
  requireAcknowledgement: true;
  maxDelegationDepth: number;
  maxTraceLength: number;
  maxContextRefs: number;
  metadata: AgentMetadata;
}>;

export const DEFAULT_AGENT_COORDINATION_POLICY: AgentCoordinationPolicy = Object.freeze({
  schemaVersion: MULTI_AGENT_SCHEMA_VERSION,
  policyId: 'agent.coordination.policy.default',
  allowedRoles: AGENT_ROLES,
  requireDistinctResponsibility: true,
  requireLeastPrivilege: true,
  requireAcknowledgement: true,
  maxDelegationDepth: 4,
  maxTraceLength: 8,
  maxContextRefs: 16,
  metadata: createAgentMetadata({ builtIn: true }),
});

export type AgentCoordinationPolicyOverrides = Partial<Omit<AgentCoordinationPolicy, 'allowedRoles' | 'requireDistinctResponsibility' | 'requireLeastPrivilege' | 'requireAcknowledgement' | 'metadata'>> & {
  allowedRoles?: readonly AgentRole[];
  requireDistinctResponsibility?: true;
  requireLeastPrivilege?: true;
  requireAcknowledgement?: true;
  metadata?: AgentMetadata;
};

export const createAgentCoordinationPolicy = (
  overrides: AgentCoordinationPolicyOverrides = Object.freeze({}),
): AgentCoordinationPolicy => Object.freeze({
  ...DEFAULT_AGENT_COORDINATION_POLICY,
  ...overrides,
  allowedRoles: Object.freeze([...(overrides.allowedRoles ?? DEFAULT_AGENT_COORDINATION_POLICY.allowedRoles)]),
  requireDistinctResponsibility: true,
  requireLeastPrivilege: true,
  requireAcknowledgement: true,
  metadata: createAgentMetadata(overrides.metadata ?? DEFAULT_AGENT_COORDINATION_POLICY.metadata),
});
