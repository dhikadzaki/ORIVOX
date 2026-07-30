export type ExtensionStatus =
  | 'declared'
  | 'validated'
  | 'registered'
  | 'enabled'
  | 'disabled'
  | 'deprecated'
  | 'failed'
  | 'rejected';

export const EXTENSION_STATUSES = Object.freeze([
  'declared',
  'validated',
  'registered',
  'enabled',
  'disabled',
  'deprecated',
  'failed',
  'rejected',
] as const satisfies readonly ExtensionStatus[]);

export const isExtensionStatus = (value: unknown): value is ExtensionStatus =>
  typeof value === 'string' && EXTENSION_STATUSES.includes(value as ExtensionStatus);
