import type { SessionMetadata } from './session-metadata.js';

export type SessionWarningCategory =
  | 'validation'
  | 'security'
  | 'serialization'
  | 'lifecycle'
  | 'registry'
  | 'store'
  | 'binding'
  | 'resume'
  | 'service';

export type SessionWarning = Readonly<{
  code: string;
  category: SessionWarningCategory;
  severity: 'low' | 'medium' | 'high';
  message: string;
  metadata: SessionMetadata;
}>;

export const createSessionWarning = (code: string, category: SessionWarningCategory, message: string, metadata: SessionMetadata = Object.freeze({})): SessionWarning => Object.freeze({
  code,
  category,
  severity: 'medium',
  message,
  metadata,
});
