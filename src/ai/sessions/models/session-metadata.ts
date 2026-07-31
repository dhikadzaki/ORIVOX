export type SessionMetadataValue = string | number | boolean;

export type SessionMetadata = Readonly<Record<string, SessionMetadataValue>>;

export const EMPTY_SESSION_METADATA: SessionMetadata = Object.freeze({});

export const isSessionMetadataValue = (value: unknown): value is SessionMetadataValue => {
  if (typeof value === 'string' || typeof value === 'boolean') return true;
  return typeof value === 'number' && Number.isFinite(value);
};

export const isSessionMetadata = (value: unknown): value is SessionMetadata => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  return Object.entries(value as Readonly<Record<string, unknown>>).every(([key, nested]) =>
    key.trim().length > 0 && isSessionMetadataValue(nested)
  );
};

export const createSessionMetadata = (metadata: SessionMetadata = EMPTY_SESSION_METADATA): SessionMetadata =>
  Object.freeze({ ...metadata });
