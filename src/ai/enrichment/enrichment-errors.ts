export type EnrichmentErrorCode =
  | 'ENRICHMENT_CONFIGURATION_ERROR'
  | 'INVALID_ENRICHMENT_INPUT'
  | 'INVALID_ENRICHMENT_OUTPUT';

export class EnrichmentError extends Error {
  readonly code: EnrichmentErrorCode;
  readonly path: string;
  readonly value?: unknown;

  constructor(details: {
    readonly code: EnrichmentErrorCode;
    readonly message: string;
    readonly path: string;
    readonly value?: unknown;
  }) {
    super(`${details.path}: ${details.message}`);
    this.name = 'EnrichmentError';
    this.code = details.code;
    this.path = details.path;
    this.value = details.value;
  }
}
