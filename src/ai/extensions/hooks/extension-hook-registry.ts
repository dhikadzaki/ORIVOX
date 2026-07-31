import type { ExtensionHookName, ExtensionManifest } from '../models/index.js';
import type { ExtensionHookBinding } from './extension-hook-binding.js';

export type ExtensionHookRegistry = Readonly<{
  bindings: readonly ExtensionHookBinding[];
}>;

export const createExtensionHookRegistry = (manifests: readonly ExtensionManifest[]): ExtensionHookRegistry => {
  const bindings = manifests.flatMap((manifest) => manifest.hooks
    .filter((hook) => hook.enabled)
    .map((hook): ExtensionHookBinding => Object.freeze({
      hookId: hook.hookId,
      extensionId: manifest.extensionId,
      hookName: hook.hookName,
      requiredCapabilities: Object.freeze([...hook.requiredCapabilities]),
      requiredPermissions: Object.freeze([...hook.requiredPermissions]),
      enabled: hook.enabled,
      metadata: Object.freeze({ ...hook.metadata }),
    })));
  return Object.freeze({ bindings: Object.freeze(bindings.sort((left, right) => `${left.hookName}:${left.extensionId}`.localeCompare(`${right.hookName}:${right.extensionId}`))) });
};

export const getHookBindingsForEvent = (registry: ExtensionHookRegistry, hookName: ExtensionHookName): readonly ExtensionHookBinding[] =>
  Object.freeze(registry.bindings.filter((binding) => binding.hookName === hookName && binding.enabled));
