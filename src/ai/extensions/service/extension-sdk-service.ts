import {
  EXTENSION_SCHEMA_VERSION,
  createExtensionError,
  createExtensionMetadata,
  deterministicExtensionInvocationId,
  type ExtensionAuditEvent,
  type ExtensionContext,
  type ExtensionHookName,
  type ExtensionManifest,
  type ExtensionMetadata,
  type ExtensionQueryResult,
  type ExtensionResult,
  type ExtensionResultEnvelope,
} from '../models/index.js';
import { buildExtensionContext, type ExtensionContextSanitizerInput } from '../context/index.js';
import { canTransitionExtensionStatus } from '../lifecycle/index.js';
import { createExtensionRegistry, registryEntryFromManifest, type ExtensionRegistry, type ExtensionRegistryEntry } from '../registry/index.js';
import { validateExtensionCapabilities, validateExtensionPermissionBoundary } from '../capabilities/index.js';
import { createExtensionHookRegistry, getHookBindingsForEvent } from '../hooks/index.js';
import { validateExtensionInvocationBoundary, validateExtensionResult } from '../invocation/index.js';
import { createExtensionValidationResult, validateExtensionManifest, type ExtensionValidationResult } from '../validation/index.js';

export type ExtensionServiceResult<TValue = ExtensionRegistry> = ExtensionQueryResult<TValue> & Readonly<{
  ok: boolean;
  validation: ExtensionValidationResult;
}>;

export type ExtensionSdkService = Readonly<{
  validateManifest(manifest: ExtensionManifest): ExtensionServiceResult<ExtensionManifest>;
  registerExtension(manifest: ExtensionManifest): ExtensionServiceResult<ExtensionRegistryEntry>;
  enableExtension(extensionId: string): ExtensionServiceResult<ExtensionRegistryEntry>;
  disableExtension(extensionId: string): ExtensionServiceResult<ExtensionRegistryEntry>;
  deprecateExtension(extensionId: string): ExtensionServiceResult<ExtensionRegistryEntry>;
  rejectExtension(extensionId: string): ExtensionServiceResult<ExtensionRegistryEntry>;
  listExtensions(): readonly ExtensionRegistryEntry[];
  getExtension(extensionId: string): ExtensionQueryResult<ExtensionRegistryEntry>;
  listHooks(): readonly ExtensionHookName[];
  getHooksForEvent(hookName: ExtensionHookName): readonly string[];
  buildContext(input: ExtensionContextSanitizerInput): ExtensionServiceResult<ExtensionContext>;
  planInvocation(context: ExtensionContext): ExtensionServiceResult<readonly string[]>;
  validateInvocation(context: ExtensionContext): ExtensionServiceResult<readonly string[]>;
  validateResult(extensionId: string, hookName: ExtensionHookName, result: ExtensionResult): ExtensionServiceResult<ExtensionResultEnvelope>;
  getAuditEvents(): readonly ExtensionAuditEvent[];
}>;

const result = <TValue>(details: Partial<ExtensionServiceResult<TValue>> = {}): ExtensionServiceResult<TValue> => Object.freeze({
  ok: details.ok ?? details.validation?.valid ?? (details.errors === undefined || details.errors.length === 0),
  found: details.found ?? details.value !== undefined,
  ...(details.value === undefined ? {} : { value: details.value }),
  validation: details.validation ?? createExtensionValidationResult(),
  warnings: Object.freeze([...(details.warnings ?? details.validation?.warnings ?? [])]),
  errors: Object.freeze([...(details.errors ?? details.validation?.errors ?? [])]),
  metadata: createExtensionMetadata(details.metadata),
});

const auditEvent = (index: number, extensionId: string, eventType: ExtensionAuditEvent['eventType'], safeSummary: string, metadata: ExtensionMetadata = Object.freeze({})): ExtensionAuditEvent => Object.freeze({
  auditId: `extension.audit.${extensionId}.${index.toString().padStart(6, '0')}`,
  extensionId,
  eventType,
  safeSummary,
  metadata: createExtensionMetadata(metadata),
});

export const createExtensionSdkService = (initialManifests: readonly ExtensionManifest[] = []): ExtensionSdkService => {
  let manifests: readonly ExtensionManifest[] = Object.freeze([...initialManifests].sort((left, right) => left.extensionId.localeCompare(right.extensionId)));
  let auditEvents: readonly ExtensionAuditEvent[] = Object.freeze([]);
  let envelopes: readonly ExtensionResultEnvelope[] = Object.freeze([]);

  const entries = (): readonly ExtensionRegistryEntry[] => Object.freeze(manifests.map(registryEntryFromManifest));
  const appendAudit = (event: ExtensionAuditEvent): void => {
    auditEvents = Object.freeze([...auditEvents, event].sort((left, right) => left.auditId.localeCompare(right.auditId)));
  };
  const replaceManifestStatus = (extensionId: string, status: ExtensionManifest['status']): ExtensionServiceResult<ExtensionRegistryEntry> => {
    const manifest = manifests.find((item) => item.extensionId === extensionId);
    if (manifest === undefined) return result({ ok: false, found: false, errors: Object.freeze([createExtensionError('EXTENSION_NOT_FOUND', 'registry', 'Extension was not found.')]) });
    if (!canTransitionExtensionStatus(manifest.status, status)) return result({ ok: false, found: true, errors: Object.freeze([createExtensionError('EXTENSION_STATUS_TRANSITION_FORBIDDEN', 'lifecycle', `Transition ${manifest.status} -> ${status} is forbidden.`)]) });
    const next = Object.freeze({ ...manifest, status });
    manifests = Object.freeze([...manifests.filter((item) => item.extensionId !== extensionId), next].sort((left, right) => left.extensionId.localeCompare(right.extensionId)));
    const entry = registryEntryFromManifest(next);
    appendAudit(auditEvent(auditEvents.length + 1, extensionId, status === 'enabled' ? 'extension.enabled' : status === 'disabled' ? 'extension.disabled' : 'extension.registered', `Extension ${status}.`));
    return result({ ok: true, found: true, value: entry });
  };

  const service: ExtensionSdkService = Object.freeze({
    validateManifest: (manifest): ExtensionServiceResult<ExtensionManifest> => {
      const validation = validateExtensionManifest(manifest);
      appendAudit(auditEvent(auditEvents.length + 1, manifest.extensionId, 'manifest.validated', validation.valid ? 'Manifest validated.' : 'Manifest rejected.'));
      return result({ ok: validation.valid, found: validation.valid, value: validation.valid ? Object.freeze({ ...manifest }) : undefined, validation });
    },
    registerExtension: (manifest): ExtensionServiceResult<ExtensionRegistryEntry> => {
      const validation = createExtensionValidationResult({
        valid: validateExtensionManifest(manifest).valid && validateExtensionCapabilities(manifest).valid && validateExtensionPermissionBoundary(manifest.permissions).valid,
        errors: Object.freeze([...validateExtensionManifest(manifest).errors, ...validateExtensionCapabilities(manifest).errors, ...validateExtensionPermissionBoundary(manifest.permissions).errors]),
      });
      if (!validation.valid) return result({ ok: false, validation });
      if (manifests.some((item) => item.extensionId === manifest.extensionId)) return result({ ok: false, found: false, errors: Object.freeze([createExtensionError('EXTENSION_REGISTRY_DUPLICATE', 'registry', 'Extension already exists.')]) });
      const registered = Object.freeze({ ...manifest, status: 'registered' as const });
      manifests = Object.freeze([...manifests, registered].sort((left, right) => left.extensionId.localeCompare(right.extensionId)));
      const entry = registryEntryFromManifest(registered);
      appendAudit(auditEvent(auditEvents.length + 1, manifest.extensionId, 'extension.registered', 'Extension registered.'));
      return result({ ok: true, found: true, value: entry, validation });
    },
    enableExtension: (extensionId): ExtensionServiceResult<ExtensionRegistryEntry> => replaceManifestStatus(extensionId, 'enabled'),
    disableExtension: (extensionId): ExtensionServiceResult<ExtensionRegistryEntry> => replaceManifestStatus(extensionId, 'disabled'),
    deprecateExtension: (extensionId): ExtensionServiceResult<ExtensionRegistryEntry> => replaceManifestStatus(extensionId, 'deprecated'),
    rejectExtension: (extensionId): ExtensionServiceResult<ExtensionRegistryEntry> => replaceManifestStatus(extensionId, 'rejected'),
    listExtensions: (): readonly ExtensionRegistryEntry[] => entries(),
    getExtension: (extensionId): ExtensionQueryResult<ExtensionRegistryEntry> => {
      const entry = entries().find((item) => item.extensionId === extensionId);
      return Object.freeze({ found: entry !== undefined, ...(entry === undefined ? {} : { value: entry }), warnings: Object.freeze([]), errors: entry === undefined ? Object.freeze([createExtensionError('EXTENSION_NOT_FOUND', 'registry', 'Extension was not found.')]) : Object.freeze([]), metadata: Object.freeze({ extensionId }) });
    },
    listHooks: (): readonly ExtensionHookName[] => Object.freeze([...new Set(manifests.flatMap((manifest) => manifest.hooks.map((hook) => hook.hookName)))].sort((left, right) => left.localeCompare(right))),
    getHooksForEvent: (hookName): readonly string[] => Object.freeze(getHookBindingsForEvent(createExtensionHookRegistry(manifests), hookName).map((binding) => binding.extensionId)),
    buildContext: (input): ExtensionServiceResult<ExtensionContext> => {
      const built = buildExtensionContext(input);
      return result({ ok: built.validation.valid, found: built.validation.valid, value: built.validation.valid ? built.context : undefined, validation: built.validation });
    },
    planInvocation: (context): ExtensionServiceResult<readonly string[]> => {
      const boundary = validateExtensionInvocationBoundary(manifests, context);
      const invocationIds = Object.freeze(boundary.invocations.map((invocation) => invocation.invocationId));
      for (const invocation of boundary.invocations) appendAudit(Object.freeze({ ...auditEvent(auditEvents.length + 1, invocation.extensionId, 'invocation.planned', 'Invocation planned.'), invocationId: invocation.invocationId, hookName: invocation.hookName }));
      return result({ ok: boundary.validation.valid, found: invocationIds.length > 0, value: invocationIds, validation: boundary.validation });
    },
    validateInvocation: (context): ExtensionServiceResult<readonly string[]> => service.planInvocation(context),
    validateResult: (extensionId, hookName, extensionResult): ExtensionServiceResult<ExtensionResultEnvelope> => {
      const invocation = Object.freeze({
        invocationId: deterministicExtensionInvocationId(extensionId, hookName, envelopes.length),
        extensionId,
        hookName,
        context: Object.freeze({ schemaVersion: EXTENSION_SCHEMA_VERSION, extensionId, hookName, metadata: Object.freeze({}) }),
        status: 'completed' as const,
        metadata: Object.freeze({}),
      });
      const validated = validateExtensionResult(invocation, extensionResult);
      if (validated.envelope !== undefined) envelopes = Object.freeze([...envelopes, validated.envelope].sort((left, right) => left.invocationId.localeCompare(right.invocationId)));
      appendAudit(Object.freeze({ ...auditEvent(auditEvents.length + 1, extensionId, validated.validation.valid ? 'invocation.completed' : 'invocation.rejected', validated.validation.valid ? 'Invocation completed.' : 'Invocation rejected.'), invocationId: invocation.invocationId, hookName }));
      return result({ ok: validated.validation.valid, found: validated.envelope !== undefined, value: validated.envelope, validation: validated.validation });
    },
    getAuditEvents: (): readonly ExtensionAuditEvent[] => Object.freeze([...auditEvents]),
  });

  createExtensionRegistry(entries());
  return service;
};
