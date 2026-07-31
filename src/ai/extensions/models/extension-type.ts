export type ExtensionType = 'internal' | 'first_party' | 'development' | 'test';

export const EXTENSION_TYPES = Object.freeze([
  'internal',
  'first_party',
  'development',
  'test',
] as const satisfies readonly ExtensionType[]);

export const isExtensionType = (value: unknown): value is ExtensionType =>
  typeof value === 'string' && EXTENSION_TYPES.includes(value as ExtensionType);
