import { createFedOpsError, type FedOpsResult } from '../federation-ops-models.js';
import type { ControlPlaneNode, RemoteExecutionRequest, RemoteExecutionResult, FederatedAgent, EdgeRuntime } from '../federation-ops-models.js';

const ok = <T>(value: T): FedOpsResult<T> => ({ ok: true, value, values: [], errors: [] });
const fail = (code: string, msg: string): FedOpsResult<never> => ({ ok: false, values: [], errors: [createFedOpsError(code, msg)] });

export const createExecutionService = () => {
  let nodes: ControlPlaneNode[] = [];
  let execReqs: RemoteExecutionRequest[] = [];
  let execResults: RemoteExecutionResult[] = [];
  let agents: FederatedAgent[] = [];
  let runtimes: EdgeRuntime[] = [];

  return {
    registerNode: (node: ControlPlaneNode): FedOpsResult<ControlPlaneNode> => { nodes = [...nodes, { ...node }]; return ok(node); },
    heartbeatNode: (nodeId: string, timestamp: string): FedOpsResult<ControlPlaneNode> => {
      const idx = nodes.findIndex((n) => n.nodeId === nodeId);
      if (idx === -1) return fail('CONTROL_PLANE_NODE_NOT_FOUND', 'Node not found.');
      nodes[idx] = { ...nodes[idx], lastHeartbeatAt: timestamp, status: 'active' as const, version: nodes[idx].version + 1 };
      return ok(nodes[idx]);
    },
    requestRemoteExecution: (req: RemoteExecutionRequest): FedOpsResult<RemoteExecutionRequest> => {
      if (!req.signatureRef || req.signatureRef.length === 0) return fail('MISSING_SIGNATURE', 'Remote execution request must have a signature.');
      if (!req.nonce || req.nonce.length === 0) return fail('MISSING_NONCE', 'Remote execution request must have a nonce for replay protection.');
      if (execReqs.some((existing) => existing.nonce === req.nonce)) return fail('DUPLICATE_NONCE', 'Nonce already used; possible replay attack.');
      if (req.expiresAt && req.expiresAt < new Date().toISOString()) return fail('EXPIRED_REQUEST', 'Remote execution request has expired.');
      execReqs = [...execReqs, { ...req }];
      return ok(req);
    },
    recordRemoteResult: (result: RemoteExecutionResult): FedOpsResult<RemoteExecutionResult> => { execResults = [...execResults, { ...result }]; return ok(result); },
    registerFederatedAgent: (agent: FederatedAgent): FedOpsResult<FederatedAgent> => { agents = [...agents, { ...agent }]; return ok(agent); },
    updateAgentStatus: (agentId: string, status: FederatedAgent['status']): FedOpsResult<FederatedAgent> => {
      const idx = agents.findIndex((a) => a.agentId === agentId);
      if (idx === -1) return fail('FEDERATED_AGENT_NOT_FOUND', 'Agent not found.');
      agents[idx] = { ...agents[idx], status };
      return ok(agents[idx]);
    },
    enrollEdgeRuntime: (runtime: EdgeRuntime): FedOpsResult<EdgeRuntime> => { runtimes = [...runtimes, { ...runtime }]; return ok(runtime); },
    revokeEdgeRuntime: (runtimeId: string): FedOpsResult<EdgeRuntime> => {
      const idx = runtimes.findIndex((r) => r.runtimeId === runtimeId);
      if (idx === -1) return fail('EDGE_RUNTIME_NOT_FOUND', 'Runtime not found.');
      runtimes[idx] = { ...runtimes[idx], status: 'revoked' as const };
      return ok(runtimes[idx]);
    },
  };
};

export type ExecutionService = ReturnType<typeof createExecutionService>;
