import { EXTENSION_SCHEMA_VERSION, deterministicExtensionInvocationId, type ExtensionContext, type ExtensionInvocation, type ExtensionManifest } from '../models/index.js';

export const planExtensionInvocations = (
  manifests: readonly ExtensionManifest[],
  context: ExtensionContext,
): readonly ExtensionInvocation[] => Object.freeze(manifests
  .filter((manifest) => manifest.status === 'enabled')
  .flatMap((manifest) => manifest.hooks
    .filter((hook) => hook.enabled && hook.hookName === context.hookName)
    .map((hook, index): ExtensionInvocation => Object.freeze({
      invocationId: deterministicExtensionInvocationId(manifest.extensionId, hook.hookName, index),
      extensionId: manifest.extensionId,
      hookName: hook.hookName,
      context: Object.freeze({ ...context, schemaVersion: EXTENSION_SCHEMA_VERSION, extensionId: manifest.extensionId }),
      status: 'planned',
      metadata: Object.freeze({ hookId: hook.hookId }),
    })))
  .sort((left, right) => left.invocationId.localeCompare(right.invocationId)));
