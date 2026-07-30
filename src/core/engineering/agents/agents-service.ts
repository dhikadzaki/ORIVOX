import { ENGINEERING_SCHEMA_VERSION, createEngineeringMetadata } from '../models.js';
import { type EngineeringAgent, type AgentRole, type Delegation, createAgentId, createDelegationId } from './agents-models.js';
import type { EngineeringResult } from '../errors.js';
import { createEngineeringResult, createEngineeringErrorResult, createEngineeringError } from '../errors.js';

export type AgentService = Readonly<{
  createAgent(role: AgentRole, capabilities: readonly string[]): EngineeringResult<EngineeringAgent>;
  delegateTask(fromAgent: EngineeringAgent, toAgent: EngineeringAgent, taskId: string, contextProjection: string): EngineeringResult<Delegation>;
  checkPermission(agent: EngineeringAgent, requiredCapability: string): EngineeringResult<boolean>;
}>;

export const createAgentService = (): AgentService => {
  const createAgent = (role: AgentRole, capabilities: readonly string[]): EngineeringResult<EngineeringAgent> => {
    const permissions: Record<AgentRole, readonly string[]> = {
      coordinator: Object.freeze(['orchestrate', 'approve', 'assign']),
      analyst: Object.freeze(['read', 'analyze', 'report']),
      implementer: Object.freeze(['read', 'write', 'test']),
      tester: Object.freeze(['read', 'test', 'report']),
      security_reviewer: Object.freeze(['read', 'audit', 'report', 'block']),
      code_reviewer: Object.freeze(['read', 'review', 'report']),
      release_reviewer: Object.freeze(['read', 'audit', 'approve', 'block']),
      operations_verifier: Object.freeze(['read', 'verify', 'report', 'rollback']),
    };

    const agent: EngineeringAgent = Object.freeze({
      schemaVersion: ENGINEERING_SCHEMA_VERSION,
      agentId: createAgentId(),
      role,
      capabilities: Object.freeze([...capabilities]),
      permissions: Object.freeze([...(permissions[role] ?? [])]),
      workspaceScope: Object.freeze([]),
      maxBudgetTokens: role === 'coordinator' ? 100000 : 50000,
      maxDelegationDepth: role === 'coordinator' ? 3 : 1,
      createdAt: new Date().toISOString(),
      metadata: createEngineeringMetadata(),
    });

    return createEngineeringResult(agent);
  };

  const delegateTask = (fromAgent: EngineeringAgent, toAgent: EngineeringAgent, taskId: string, contextProjection: string): EngineeringResult<Delegation> => {
    if (toAgent.maxDelegationDepth <= 0) {
      return createEngineeringErrorResult(
        createEngineeringError('ENGINEERING_TASK_BLOCKED', `Agent ${toAgent.role} cannot delegate further`, undefined, 'AgentService'),
      );
    }

    const delegation: Delegation = Object.freeze({
      delegationId: createDelegationId(),
      fromAgentId: fromAgent.agentId,
      toAgentId: toAgent.agentId,
      taskId,
      contextProjection,
      deadline: new Date(Date.now() + 3600000).toISOString(),
      status: 'active',
    });

    return createEngineeringResult(delegation);
  };

  const checkPermission = (agent: EngineeringAgent, requiredCapability: string): EngineeringResult<boolean> => {
    return createEngineeringResult(agent.capabilities.includes(requiredCapability) || agent.permissions.includes(requiredCapability));
  };

  return Object.freeze({ createAgent, delegateTask, checkPermission });
};
