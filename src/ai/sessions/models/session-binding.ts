import type { SessionMetadata } from './session-metadata.js';

export type SessionBindingType = 'execution' | 'stream' | 'governance' | 'report' | 'artifact' | 'context';

export type SessionBindingStatus = 'active' | 'completed' | 'failed' | 'detached';

export type SessionBinding = Readonly<{
  bindingId: string;
  sessionId: string;
  bindingType: SessionBindingType;
  targetId: string;
  status: SessionBindingStatus;
  safeLabel: string;
  metadata: SessionMetadata;
}>;

const sanitizeBindingSegment = (value: string): string => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '.').replace(/^\.+|\.+$/gu, '');
  return normalized.length > 0 ? normalized : 'ref';
};

export const deterministicSessionBindingId = (sessionId: string, bindingType: SessionBindingType, targetId: string): string =>
  `binding.${sanitizeBindingSegment(sessionId)}.${bindingType}.${sanitizeBindingSegment(targetId)}`;

export const createSessionBinding = (details: Omit<SessionBinding, 'bindingId'> & Readonly<{ bindingId?: string }>): SessionBinding => Object.freeze({
  bindingId: details.bindingId ?? deterministicSessionBindingId(details.sessionId, details.bindingType, details.targetId),
  sessionId: details.sessionId,
  bindingType: details.bindingType,
  targetId: details.targetId,
  status: details.status,
  safeLabel: details.safeLabel,
  metadata: Object.freeze({ ...details.metadata }),
});
