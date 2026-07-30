export type StreamMetadataValue = string | number | boolean | null;

export type StreamMetadata = Readonly<Record<string, StreamMetadataValue>>;

export const EMPTY_STREAM_METADATA: StreamMetadata = Object.freeze({});

export const isStreamMetadataValue = (value: unknown): value is StreamMetadataValue => {
  if (value === null) return true;
  if (typeof value === 'string' || typeof value === 'boolean') return true;
  return typeof value === 'number' && Number.isFinite(value);
};

export const isStreamMetadata = (value: unknown): value is StreamMetadata => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  return Object.entries(value as Readonly<Record<string, unknown>>).every(([key, nested]) =>
    key.trim().length > 0 && isStreamMetadataValue(nested)
  );
};

export const createStreamMetadata = (metadata: StreamMetadata = EMPTY_STREAM_METADATA): StreamMetadata =>
  Object.freeze({ ...metadata });
