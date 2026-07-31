export type ApiEndpoint = Readonly<{
  endpoint: string;
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  version: string;
  requestSchema: string;
  responseSchema: string;
  errorSchemas: readonly string[];
  authRequired: boolean;
  rateLimit?: number;
  idempotent: boolean;
}>;

export type EventContract = Readonly<{
  eventName: string;
  version: string;
  payloadSchema: string;
  compatibility: 'backward' | 'forward' | 'none';
}>;

export type ContractChange = Readonly<{
  contractId: string;
  type: 'api' | 'event';
  change: string;
  breaking: boolean;
}>;

export const createContractId = (id?: string): string =>
  id ?? `eng-contract-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
