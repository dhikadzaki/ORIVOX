import {
  deterministicExtensionId,
  type ExtensionCapability,
  type ExtensionHook,
  type ExtensionManifest,
  type ExtensionPermission,
  type ExtensionResult,
} from '../../src/ai/extensions/index.js';

const sampleCapabilities = Object.freeze(['read_session_summary', 'produce_safe_annotation'] as const satisfies readonly ExtensionCapability[]);
const samplePermissions = Object.freeze(['session.read.safe', 'annotation.write.safe'] as const satisfies readonly ExtensionPermission[]);
const sampleHooks = Object.freeze([
  Object.freeze({
    hookId: 'hook.architecture.annotation',
    hookName: 'architecture.annotation.requested',
    requiredCapabilities: sampleCapabilities,
    requiredPermissions: samplePermissions,
    enabled: true,
    metadata: Object.freeze({ source: 'test' }),
  }),
] as const satisfies readonly ExtensionHook[]);

export const sampleExtensionManifest = (overrides: Partial<ExtensionManifest> = {}): ExtensionManifest => Object.freeze({
  schemaVersion: '1.0',
  extensionId: deterministicExtensionId('orivox', 'architecture-linter'),
  name: 'Architecture Linter',
  version: '1.0.0',
  type: 'internal',
  status: 'declared',
  description: 'Produces safe architecture annotations.',
  capabilities: sampleCapabilities,
  permissions: samplePermissions,
  hooks: sampleHooks,
  metadata: Object.freeze({ source: 'test' }),
  ...overrides,
});

export const sampleExtensionResult = (overrides: Partial<ExtensionResult> = {}): ExtensionResult => Object.freeze({
  status: 'success',
  safeSummary: 'Safe extension annotation completed.',
  annotations: Object.freeze(['Use explicit boundaries.']),
  warnings: Object.freeze([]),
  errors: Object.freeze([]),
  metadata: Object.freeze({ source: 'test' }),
  ...overrides,
});
