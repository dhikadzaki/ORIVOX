export type ExtensionId = string;

const sanitizeExtensionSegment = (value: string): string => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '-').replace(/^-+|-+$/gu, '');
  return normalized.length > 0 ? normalized : 'unnamed';
};

export const deterministicExtensionId = (namespace: string, name: string): ExtensionId =>
  `extension.${sanitizeExtensionSegment(namespace)}.${sanitizeExtensionSegment(name)}`;

export const deterministicExtensionInvocationId = (extensionId: string, hookName: string, stableIndex: number): string => {
  if (!Number.isInteger(stableIndex) || stableIndex < 0) throw new Error('stableIndex must be a non-negative integer');
  return `extension.invocation.${sanitizeExtensionSegment(extensionId)}.${sanitizeExtensionSegment(hookName)}.${stableIndex.toString().padStart(6, '0')}`;
};
