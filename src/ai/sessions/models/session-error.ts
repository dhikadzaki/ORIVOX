import type { SessionMetadata } from './session-metadata.js';

export type SessionErrorCategory =
  | 'validation'
  | 'security'
  | 'serialization'
  | 'lifecycle'
  | 'registry'
  | 'store'
  | 'binding'
  | 'resume'
  | 'service'
  | 'not_found';

export type SessionError = Readonly<{
  code: string;
  category: SessionErrorCategory;
  severity: 'medium' | 'high' | 'critical';
  message: string;
  recoverable: boolean;
  metadata: SessionMetadata;
}>;

export const createSessionError = (code: string, category: SessionErrorCategory, message: string, metadata: SessionMetadata = Object.freeze({})): SessionError => Object.freeze({
  code,
  category,
  severity: 'high',
  message,
  recoverable: true,
  metadata,
});
