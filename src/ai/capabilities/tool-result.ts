import {
  CAPABILITY_SCHEMA_VERSION,
  createCapabilityMetadata,
  type CapabilityToolResultEnvelope,
} from './models.js';

export type CreateCapabilityToolResultEnvelopeInput = Omit<CapabilityToolResultEnvelope, 'schemaVersion' | 'outputTrust' | 'warnings' | 'errors' | 'metadata'> & Readonly<{
  warnings?: CapabilityToolResultEnvelope['warnings'];
  errors?: CapabilityToolResultEnvelope['errors'];
  metadata?: CapabilityToolResultEnvelope['metadata'];
}>;

export const createCapabilityToolResultEnvelope = (input: CreateCapabilityToolResultEnvelopeInput): CapabilityToolResultEnvelope => Object.freeze({
  schemaVersion: CAPABILITY_SCHEMA_VERSION,
  resultId: input.resultId,
  requestId: input.requestId,
  capabilityId: input.capabilityId,
  adapterId: input.adapterId,
  status: input.status,
  output: input.output,
  outputTrust: 'untrusted',
  safeSummary: input.safeSummary,
  warnings: Object.freeze([...(input.warnings ?? [])]),
  errors: Object.freeze([...(input.errors ?? [])]),
  metadata: createCapabilityMetadata(input.metadata),
});
