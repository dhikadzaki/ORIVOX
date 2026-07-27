import { mkdir } from 'node:fs/promises';
import path from 'node:path';

import { Workspace, WorkspaceError } from '../../core/knowledge/workspace.js';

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
