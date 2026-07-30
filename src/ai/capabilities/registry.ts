import {
  CAPABILITY_SCHEMA_VERSION,
  createCapabilityError,
  createCapabilityMetadata,
  type CapabilityContract,
  type CapabilityError,
  type CapabilityMetadata,
} from './models.js';
import { validateCapabilityContract } from './validation.js';

export type CapabilityRegistryResult<TValue = CapabilityContract> = Readonly<{
  ok: boolean;
  value?: TValue;
  values: readonly TValue[];
  errors: readonly CapabilityError[];
  metadata: CapabilityMetadata;
}>;

export type CapabilityContractRegistry = Readonly<{
  register(contract: CapabilityContract): CapabilityRegistryResult;
  get(capabilityId: string): CapabilityContract | undefined;
  list(): readonly CapabilityContract[];
}>;

const registryResult = <TValue>(details: Partial<CapabilityRegistryResult<TValue>> = {}): CapabilityRegistryResult<TValue> => Object.freeze({
  ok: details.ok ?? (details.errors === undefined || details.errors.length === 0),
  ...(details.value === undefined ? {} : { value: details.value }),
  values: Object.freeze([...(details.values ?? [])]),
  errors: Object.freeze([...(details.errors ?? [])]),
  metadata: createCapabilityMetadata(details.metadata),
});

const contract = (details: Omit<CapabilityContract, 'schemaVersion' | 'metadata' | 'outputTrustBoundary'> & { metadata?: CapabilityContract['metadata'] }): CapabilityContract => Object.freeze({
  schemaVersion: CAPABILITY_SCHEMA_VERSION,
  ...details,
  allowedScopes: Object.freeze([...details.allowedScopes]),
  permissions: Object.freeze([...details.permissions]),
  limits: Object.freeze({ ...details.limits }),
  outputTrustBoundary: 'untrusted',
  metadata: createCapabilityMetadata(details.metadata),
});

export const DEFAULT_CAPABILITY_CONTRACTS = Object.freeze([
  contract({ capabilityId: 'capability.knowledge.read.safe', title: 'Read safe knowledge', description: 'Read safe projected knowledge references.', riskLevel: 'low', allowedScopes: Object.freeze(['project', 'workspace']), permissions: Object.freeze(['knowledge.read.safe']), requiresApproval: false, limits: Object.freeze({ maxInvocationsPerExecution: 100, maxOutputBytes: 64 * 1024 }) }),
  contract({ capabilityId: 'capability.session.read.safe', title: 'Read safe session summary', description: 'Read sanitized session summaries and safe references.', riskLevel: 'low', allowedScopes: Object.freeze(['session', 'project']), permissions: Object.freeze(['session.read.safe']), requiresApproval: false, limits: Object.freeze({ maxInvocationsPerExecution: 50, maxOutputBytes: 32 * 1024 }) }),
  contract({ capabilityId: 'capability.report.read.safe', title: 'Read safe report summary', description: 'Read sanitized execution or architecture report summaries.', riskLevel: 'low', allowedScopes: Object.freeze(['project', 'workspace']), permissions: Object.freeze(['report.read.safe']), requiresApproval: false, limits: Object.freeze({ maxInvocationsPerExecution: 50, maxOutputBytes: 64 * 1024 }) }),
  contract({ capabilityId: 'capability.workspace.read', title: 'Read scoped workspace data', description: 'Request scoped workspace read access through an authorized adapter.', riskLevel: 'medium', allowedScopes: Object.freeze(['workspace']), permissions: Object.freeze(['filesystem.read.scoped', 'tool.invoke']), requiresApproval: false, limits: Object.freeze({ maxInvocationsPerExecution: 25, maxInputBytes: 16 * 1024, maxOutputBytes: 64 * 1024 }) }),
  contract({ capabilityId: 'capability.workspace.write', title: 'Write scoped workspace data', description: 'Request scoped workspace write access through an authorized adapter.', riskLevel: 'high', allowedScopes: Object.freeze(['workspace']), permissions: Object.freeze(['filesystem.write.scoped', 'tool.invoke']), requiresApproval: true, limits: Object.freeze({ maxInvocationsPerExecution: 10, maxInputBytes: 16 * 1024, maxOutputBytes: 32 * 1024 }) }),
  contract({ capabilityId: 'capability.network.call', title: 'Call scoped network target', description: 'Request scoped network access through an authorized adapter.', riskLevel: 'high', allowedScopes: Object.freeze(['external']), permissions: Object.freeze(['network.call.scoped', 'tool.invoke']), requiresApproval: true, limits: Object.freeze({ maxInvocationsPerExecution: 10, maxInputBytes: 16 * 1024, maxOutputBytes: 64 * 1024, timeoutMs: 30_000 }) }),
  contract({ capabilityId: 'capability.shell.execute', title: 'Execute shell command', description: 'Request shell execution through an authorized adapter.', riskLevel: 'critical', allowedScopes: Object.freeze(['system', 'workspace']), permissions: Object.freeze(['shell.execute', 'tool.invoke']), requiresApproval: true, limits: Object.freeze({ maxInvocationsPerExecution: 1, maxInputBytes: 4 * 1024, maxOutputBytes: 16 * 1024, timeoutMs: 10_000 }) }),
  contract({ capabilityId: 'capability.provider.call', title: 'Call AI provider', description: 'Request provider execution through the AI orchestrator boundary.', riskLevel: 'high', allowedScopes: Object.freeze(['project']), permissions: Object.freeze(['provider.call']), requiresApproval: true, limits: Object.freeze({ maxInvocationsPerExecution: 10, maxInputBytes: 64 * 1024, maxOutputBytes: 64 * 1024 }) }),
  contract({ capabilityId: 'capability.extension.invoke', title: 'Invoke extension', description: 'Request extension invocation through the extension SDK boundary.', riskLevel: 'medium', allowedScopes: Object.freeze(['project']), permissions: Object.freeze(['extension.invoke', 'tool.invoke']), requiresApproval: false, limits: Object.freeze({ maxInvocationsPerExecution: 25, maxInputBytes: 16 * 1024, maxOutputBytes: 32 * 1024 }) }),
] as const satisfies readonly CapabilityContract[]);

const sortContracts = (contracts: readonly CapabilityContract[]): readonly CapabilityContract[] =>
  Object.freeze([...contracts].sort((left, right) => left.capabilityId.localeCompare(right.capabilityId)));

export const createInMemoryCapabilityContractRegistry = (
  initialContracts: readonly CapabilityContract[] = DEFAULT_CAPABILITY_CONTRACTS,
): CapabilityContractRegistry => {
  let contracts = sortContracts(initialContracts);
  return Object.freeze({
    register: (item): CapabilityRegistryResult => {
      const validation = validateCapabilityContract(item);
      if (!validation.valid) return registryResult({ ok: false, values: contracts, errors: validation.errors });
      if (contracts.some((existing) => existing.capabilityId === item.capabilityId)) return registryResult({ ok: false, values: contracts, errors: Object.freeze([createCapabilityError('CAPABILITY_CONTRACT_DUPLICATE', 'Capability contract already exists.')]) });
      contracts = sortContracts([...contracts, item]);
      return registryResult({ value: item, values: contracts });
    },
    get: (capabilityId): CapabilityContract | undefined => contracts.find((item) => item.capabilityId === capabilityId),
    list: (): readonly CapabilityContract[] => Object.freeze([...contracts]),
  });
};
