import type { DataDomain, DataStore, IntegrationContract, IntegrationFailure, OwnershipConflict, DataFlowValidation } from './types.js';
import { DATA_INTEGRATION_SCHEMA_VERSION, deterministicDataDomainId, deterministicDataStoreId, deterministicIntegrationContractId } from './types.js';
import type { RetentionPolicy, IntegrationSecurity, DataClassification, DataStoreType, IntegrationEndpoint, DataFormat, IntegrationType } from './types.js';

export interface DataIntegrationRepository {
  saveDomain(domain: DataDomain): Promise<void>;
  loadDomain(domainId: string): Promise<DataDomain | null>;
  listDomains(projectId: string): Promise<readonly DataDomain[]>;
  saveStore(store: DataStore): Promise<void>;
  loadStore(storeId: string): Promise<DataStore | null>;
  listStores(projectId: string): Promise<readonly DataStore[]>;
  saveContract(contract: IntegrationContract): Promise<void>;
  loadContract(contractId: string): Promise<IntegrationContract | null>;
  listContracts(projectId: string): Promise<readonly IntegrationContract[]>;
  saveFailure(failure: IntegrationFailure): Promise<void>;
  listFailures(projectId: string): Promise<readonly IntegrationFailure[]>;
  saveConflict(conflict: OwnershipConflict): Promise<void>;
  listConflicts(projectId: string): Promise<readonly OwnershipConflict[]>;
  saveValidation(validation: DataFlowValidation): Promise<void>;
  listValidations(projectId: string): Promise<readonly DataFlowValidation[]>;
}

export type CreateDataDomainInput = Readonly<{
  projectId: string;
  name: string;
  owner: string;
  classification: DataClassification;
  sourceOfTruth: string;
  retention: RetentionPolicy;
  consistency?: ConsistencyRequirement;
  tags?: readonly string[];
  timestamp?: string;
}>;

type ConsistencyRequirement = 'strong' | 'eventual' | 'causal' | 'read_your_writes' | 'bounded_staleness';

export type CreateDataStoreInput = Readonly<{
  projectId: string;
  name: string;
  type: DataStoreType;
  technology: string;
  schema: string;
  ownership: string;
  domainId: string;
  tags?: readonly string[];
  timestamp?: string;
}>;

export type CreateIntegrationContractInput = Readonly<{
  projectId: string;
  name: string;
  type: IntegrationType;
  protocol: string;
  format: DataFormat;
  endpoints: readonly IntegrationEndpoint[];
  security: IntegrationSecurity;
  timestamp?: string;
}>;

export interface DataIntegrationService {
  registerDomain(input: CreateDataDomainInput): Promise<DataDomain>;
  registerStore(input: CreateDataStoreInput): Promise<DataStore>;
  registerContract(input: CreateIntegrationContractInput): Promise<IntegrationContract>;
  listDomains(projectId: string): Promise<readonly DataDomain[]>;
  listStores(projectId: string): Promise<readonly DataStore[]>;
  listContracts(projectId: string): Promise<readonly IntegrationContract[]>;
}

export const createDataIntegrationService = (
  repo: DataIntegrationRepository,
): DataIntegrationService => {
  const registerDomain = async (input: CreateDataDomainInput): Promise<DataDomain> => {
    const timestamp = input.timestamp ?? new Date().toISOString();
    const domainId = deterministicDataDomainId(input.projectId, input.name);
    const domain: DataDomain = Object.freeze({
      schemaVersion: DATA_INTEGRATION_SCHEMA_VERSION,
      domainId,
      projectId: input.projectId,
      name: input.name.trim(),
      owner: input.owner.trim(),
      classification: input.classification,
      sourceOfTruth: input.sourceOfTruth.trim(),
      lifecycle: 'active',
      retention: Object.freeze({ ...input.retention, complianceRegulations: Object.freeze([...input.retention.complianceRegulations]) }),
      consistency: input.consistency ?? 'strong',
      tags: input.tags ? Object.freeze([...input.tags]) : Object.freeze([]),
      version: 1,
      createdAt: timestamp,
      updatedAt: timestamp,
      metadata: Object.freeze({}),
    });
    await repo.saveDomain(domain);
    return domain;
  };

  const registerStore = async (input: CreateDataStoreInput): Promise<DataStore> => {
    const timestamp = input.timestamp ?? new Date().toISOString();
    const storeId = deterministicDataStoreId(input.projectId, input.name);
    const store: DataStore = Object.freeze({
      schemaVersion: DATA_INTEGRATION_SCHEMA_VERSION,
      storeId,
      projectId: input.projectId,
      name: input.name.trim(),
      type: input.type,
      technology: input.technology.trim(),
      schema: input.schema.trim(),
      ownership: input.ownership.trim(),
      domainId: input.domainId,
      tags: input.tags ? Object.freeze([...input.tags]) : Object.freeze([]),
      version: 1,
      createdAt: timestamp,
      updatedAt: timestamp,
      metadata: Object.freeze({}),
    });
    await repo.saveStore(store);
    return store;
  };

  const registerContract = async (input: CreateIntegrationContractInput): Promise<IntegrationContract> => {
    const timestamp = input.timestamp ?? new Date().toISOString();
    const contractId = deterministicIntegrationContractId(input.projectId, input.name);
    const contract: IntegrationContract = Object.freeze({
      schemaVersion: DATA_INTEGRATION_SCHEMA_VERSION,
      contractId,
      projectId: input.projectId,
      name: input.name.trim(),
      type: input.type,
      protocol: input.protocol.trim(),
      format: input.format,
      endpoints: Object.freeze(input.endpoints.map(e => Object.freeze({ ...e, retryPolicy: Object.freeze({ ...e.retryPolicy, retryableStatuses: Object.freeze([...e.retryPolicy.retryableStatuses]) }) }))),
      security: Object.freeze({ ...input.security, complianceStandards: Object.freeze([...input.security.complianceStandards]) }),
      version: 1,
      createdAt: timestamp,
      updatedAt: timestamp,
      metadata: Object.freeze({}),
    });
    await repo.saveContract(contract);
    return contract;
  };

  const listDomains = async (projectId: string): Promise<readonly DataDomain[]> =>
    repo.listDomains(projectId);

  const listStores = async (projectId: string): Promise<readonly DataStore[]> =>
    repo.listStores(projectId);

  const listContracts = async (projectId: string): Promise<readonly IntegrationContract[]> =>
    repo.listContracts(projectId);

  return Object.freeze({ registerDomain, registerStore, registerContract, listDomains, listStores, listContracts }) satisfies DataIntegrationService;
};
