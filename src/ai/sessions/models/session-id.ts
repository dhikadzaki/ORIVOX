export type SessionId = string;

const sanitizeSessionScope = (scope: string): string => {
  const normalized = scope.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '.').replace(/^\.+|\.+$/gu, '');
  return normalized.length > 0 ? normalized : 'general';
};

export const deterministicSessionId = (scope: string, stableIndex: number): SessionId => {
  if (!Number.isInteger(stableIndex) || stableIndex < 0) {
    throw new Error('stableIndex must be a non-negative integer');
  }
  return `session.${sanitizeSessionScope(scope)}.${stableIndex.toString().padStart(6, '0')}`;
};
