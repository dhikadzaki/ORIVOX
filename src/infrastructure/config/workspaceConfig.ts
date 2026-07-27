import { mkdir } from 'node:fs/promises';
import path from 'node:path';

import {
  Workspace,
  WorkspaceError,
  WorkspaceProviderConfig,
} from '../../core/knowledge/workspace.js';

export const WORKSPACE_DIR_NAME = '.orivox';
export const WORKSPACE_FILE_NAME = 'workspace.json';

export const getWorkspaceDir = (cwd: string): string => {
  return path.join(cwd, WORKSPACE_DIR_NAME);
};

export const getWorkspaceFilePath = (cwd: string): string => {
  return path.join(getWorkspaceDir(cwd), WORKSPACE_FILE_NAME);
};

const ISO_TIMESTAMP_PATTERN =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

const isNonEmptyString = (value: unknown): value is string => {
  return typeof value === 'string' && value.trim().length > 0;
};

const isStrictIsoTimestamp = (value: unknown): value is string => {
  if (typeof value !== 'string' || !ISO_TIMESTAMP_PATTERN.test(value)) {
    return false;
  }

  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString() === value;
};

const ENVIRONMENT_NAME_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;
const PROVIDER_NAME_PATTERN = /^[A-Za-z][A-Za-z0-9-]*$/;

const validateProviderConfig = (value: unknown): WorkspaceProviderConfig => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new WorkspaceError('Workspace provider configuration must be an object.', 'INVALID');
  }

  const record = value as Record<string, unknown>;
  const allowedKeys = new Set([
    'name',
    'model',
    'endpoint',
    'timeoutMs',
    'retry',
    'credentialEnv',
  ]);
  const unknownKey = Object.keys(record).find((key) => !allowedKeys.has(key));
  if (unknownKey) {
    throw new WorkspaceError(
      `Workspace provider configuration contains unknown field '${unknownKey}'.`,
      'INVALID'
    );
  }
  if (
    !isNonEmptyString(record.name) ||
    !PROVIDER_NAME_PATTERN.test(record.name)
  ) {
    throw new WorkspaceError('Workspace provider name must be a valid provider identifier.', 'INVALID');
  }
  for (const key of ['model', 'endpoint'] as const) {
    if (record[key] !== undefined && !isNonEmptyString(record[key])) {
      throw new WorkspaceError(`Workspace provider ${key} must be a non-empty string.`, 'INVALID');
    }
  }
  if (
    record.timeoutMs !== undefined &&
    (!Number.isInteger(record.timeoutMs) ||
      (record.timeoutMs as number) < 100 ||
      (record.timeoutMs as number) > 300_000)
  ) {
    throw new WorkspaceError(
      'Workspace provider timeoutMs must be an integer from 100 to 300000.',
      'INVALID'
    );
  }
  if (
    record.credentialEnv !== undefined &&
    (typeof record.credentialEnv !== 'string' ||
      !ENVIRONMENT_NAME_PATTERN.test(record.credentialEnv))
  ) {
    throw new WorkspaceError(
      'Workspace provider credentialEnv must be an environment variable name.',
      'INVALID'
    );
  }

  let retry: WorkspaceProviderConfig['retry'];
  if (record.retry !== undefined) {
    if (
      typeof record.retry !== 'object' ||
      record.retry === null ||
      Array.isArray(record.retry)
    ) {
      throw new WorkspaceError('Workspace provider retry must be an object.', 'INVALID');
    }
    const retryRecord = record.retry as Record<string, unknown>;
    const unknownRetryKey = Object.keys(retryRecord).find(
      (key) => key !== 'maxAttempts' && key !== 'baseDelayMs'
    );
    if (unknownRetryKey) {
      throw new WorkspaceError(
        `Workspace provider retry contains unknown field '${unknownRetryKey}'.`,
        'INVALID'
      );
    }
    if (
      !Number.isInteger(retryRecord.maxAttempts) ||
      (retryRecord.maxAttempts as number) < 1 ||
      (retryRecord.maxAttempts as number) > 5 ||
      !Number.isInteger(retryRecord.baseDelayMs) ||
      (retryRecord.baseDelayMs as number) < 0 ||
      (retryRecord.baseDelayMs as number) > 10_000
    ) {
      throw new WorkspaceError(
        'Workspace provider retry requires maxAttempts from 1 to 5 and baseDelayMs from 0 to 10000.',
        'INVALID'
      );
    }
    retry = {
      maxAttempts: retryRecord.maxAttempts as number,
      baseDelayMs: retryRecord.baseDelayMs as number,
    };
  }

  return {
    name: record.name,
    ...(record.model === undefined ? {} : { model: record.model as string }),
    ...(record.endpoint === undefined
      ? {}
      : { endpoint: record.endpoint as string }),
    ...(record.timeoutMs === undefined
      ? {}
      : { timeoutMs: record.timeoutMs as number }),
    ...(retry === undefined ? {} : { retry }),
    ...(record.credentialEnv === undefined
      ? {}
      : { credentialEnv: record.credentialEnv as string }),
  };
};

export const validateWorkspace = (data: unknown): Workspace => {
  if (typeof data !== 'object' || data === null) {
    throw new WorkspaceError('Invalid workspace file format.', 'INVALID');
  }

  const record = data as Record<string, unknown>;
  const allowedKeys = new Set([
    'name',
    'version',
    'path',
    'initialized',
    'createdAt',
    'updatedAt',
    'provider',
  ]);
  const unknownKey = Object.keys(record).find((key) => !allowedKeys.has(key));
  if (unknownKey) {
    throw new WorkspaceError(
      `Workspace file contains unknown field '${unknownKey}'.`,
      'INVALID'
    );
  }

  const name = record.name;
  const version = record.version;
  const pathValue = record.path;
  const initialized = record.initialized;
  const createdAt = record.createdAt;
  const updatedAt = record.updatedAt;
  const provider =
    record.provider === undefined
      ? undefined
      : validateProviderConfig(record.provider);

  if (
    !isNonEmptyString(name) ||
    !isNonEmptyString(version) ||
    !isNonEmptyString(pathValue)
  ) {
    throw new WorkspaceError(
      'Workspace file must contain non-empty name, version, and path fields.',
      'INVALID'
    );
  }

  if (typeof initialized !== 'boolean') {
    throw new WorkspaceError(
      'Workspace file must contain a boolean initialized field.',
      'INVALID'
    );
  }

  if (!isStrictIsoTimestamp(createdAt) || !isStrictIsoTimestamp(updatedAt)) {
    throw new WorkspaceError(
      'Workspace file must contain valid ISO createdAt and updatedAt timestamps.',
      'INVALID'
    );
  }

  return {
    name,
    version,
    path: pathValue,
    initialized,
    createdAt,
    updatedAt,
    ...(provider === undefined ? {} : { provider }),
  };
};

export const createDefaultWorkspace = (cwd: string, name: string): Workspace => {
  const now = new Date().toISOString();
  return {
    name,
    version: '0.1.0',
    path: cwd,
    initialized: true,
    createdAt: now,
    updatedAt: now,
  };
};

export const ensureWorkspaceDir = async (cwd: string): Promise<void> => {
  await mkdir(getWorkspaceDir(cwd), { recursive: true });
};
