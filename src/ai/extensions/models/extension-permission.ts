export type ExtensionPermission =
  | 'session.read.safe'
  | 'stream.read.safe'
  | 'governance.read.safe'
  | 'observability.read.safe'
  | 'report.read.safe'
  | 'annotation.write.safe'
  | 'validation.write.safe'
  | 'warning.write.safe';

export const EXTENSION_PERMISSIONS = Object.freeze([
  'session.read.safe',
  'stream.read.safe',
  'governance.read.safe',
  'observability.read.safe',
  'report.read.safe',
  'annotation.write.safe',
  'validation.write.safe',
  'warning.write.safe',
] as const satisfies readonly ExtensionPermission[]);

export const FORBIDDEN_EXTENSION_PERMISSIONS = Object.freeze([
  'provider.call',
  'exporter.call',
  'orchestrator.control',
  'prompt.raw.read',
  'response.raw.read',
  'chain_of_thought.read',
  'secret.read',
  'filesystem.write',
  'filesystem.read.unrestricted',
  'network.call',
  'package.install',
  'shell.execute',
  'session.auth',
  'user.permission.modify',
  'extension.install.remote',
] as const);

export const isExtensionPermission = (value: unknown): value is ExtensionPermission =>
  typeof value === 'string' && EXTENSION_PERMISSIONS.includes(value as ExtensionPermission);
