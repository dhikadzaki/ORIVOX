import type { ExtensionStatus } from '../models/index.js';

export const EXTENSION_ALLOWED_TRANSITIONS = Object.freeze({
  declared: Object.freeze(['validated', 'rejected'] as const),
  validated: Object.freeze(['registered', 'rejected'] as const),
  registered: Object.freeze(['enabled', 'disabled', 'rejected'] as const),
  enabled: Object.freeze(['disabled', 'deprecated', 'failed'] as const),
  disabled: Object.freeze(['enabled', 'deprecated', 'failed'] as const),
  deprecated: Object.freeze(['disabled'] as const),
  failed: Object.freeze(['disabled'] as const),
  rejected: Object.freeze([] as const),
} satisfies Readonly<Record<ExtensionStatus, readonly ExtensionStatus[]>>);

export const canTransitionExtensionStatus = (from: ExtensionStatus, to: ExtensionStatus): boolean =>
  from === to || (EXTENSION_ALLOWED_TRANSITIONS[from] as readonly ExtensionStatus[]).includes(to);
