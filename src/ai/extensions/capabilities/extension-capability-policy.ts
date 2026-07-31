export type ExtensionCapabilityPolicy = Readonly<{
  allowSessionSafeRead: boolean;
  allowStreamSafeRead: boolean;
  allowGovernanceSafeRead: boolean;
  allowObservabilitySafeRead: boolean;
  allowReportSafeRead: boolean;
  allowSafeAnnotations: boolean;
  allowSafeValidation: boolean;
  allowSafeWarnings: boolean;
  forbidProviderCalls: true;
  forbidExporterCalls: true;
  forbidRawPromptAccess: true;
  forbidRawProviderResponseAccess: true;
  forbidChainOfThoughtAccess: true;
  forbidSecretAccess: true;
  forbidShellExecution: true;
  forbidNetworkAccess: true;
  forbidPackageInstall: true;
  forbidFilesystemAccess: true;
}>;

export const DEFAULT_EXTENSION_CAPABILITY_POLICY: ExtensionCapabilityPolicy = Object.freeze({
  allowSessionSafeRead: true,
  allowStreamSafeRead: true,
  allowGovernanceSafeRead: true,
  allowObservabilitySafeRead: true,
  allowReportSafeRead: true,
  allowSafeAnnotations: true,
  allowSafeValidation: true,
  allowSafeWarnings: true,
  forbidProviderCalls: true,
  forbidExporterCalls: true,
  forbidRawPromptAccess: true,
  forbidRawProviderResponseAccess: true,
  forbidChainOfThoughtAccess: true,
  forbidSecretAccess: true,
  forbidShellExecution: true,
  forbidNetworkAccess: true,
  forbidPackageInstall: true,
  forbidFilesystemAccess: true,
});
