import { randomUUID } from 'node:crypto';
import {
  access,
  link,
  open,
  readFile,
  rename,
  unlink,
  type FileHandle,
} from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';

import {
  Workspace,
  WorkspaceError,
  WorkspaceSummary,
} from '../../core/knowledge/workspace.js';
import {
  WorkspaceRecoveryResult,
  WorkspaceRepository,
} from '../../application/ports/workspace-repository.js';

import {
  createDefaultWorkspace,
  ensureWorkspaceDir,
  getWorkspaceFilePath,
  validateWorkspace,
} from '../config/workspaceConfig.js';

export type { WorkspaceRepository } from '../../application/ports/workspace-repository.js';

const hasErrorCode = (error: unknown, code: string): boolean => {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === code
  );
};

const createIoError = (message: string, cause: unknown): WorkspaceError => {
  const detail =
    cause instanceof Error && cause.message ? ` ${cause.message}` : '';
  return new WorkspaceError(`${message}${detail}`, 'IO', { cause });
};

const createInvalidError = (message: string, cause: unknown): WorkspaceError => {
  const detail =
    cause instanceof Error && cause.message ? ` ${cause.message}` : '';
  return new WorkspaceError(`${message}${detail}`, 'INVALID', { cause });
};

const serializeWorkspace = (workspace: Workspace): string => {
  return `${JSON.stringify(workspace, null, 2)}\n`;
};

export const createFileWorkspaceRepository = (cwd: string): WorkspaceRepository => {
  const filePath = getWorkspaceFilePath(cwd);
  const lockPath = `${filePath}.lock`;

  const exists = async (): Promise<boolean> => {
    try {
      await access(filePath);
      return true;
    } catch (error) {
      if (hasErrorCode(error, 'ENOENT')) return false;
      throw createIoError(
        `Failed to check workspace configuration at "${filePath}".`,
        error
      );
    }
  };

  const load = async (): Promise<Workspace | null> => {
    let raw: string;
    try {
      raw = await readFile(filePath, 'utf-8');
    } catch (error) {
      if (hasErrorCode(error, 'ENOENT')) return null;
      throw createIoError('Failed to read workspace configuration.', error);
    }

    try {
      return validateWorkspace(JSON.parse(raw) as unknown);
    } catch (error) {
      if (error instanceof WorkspaceError) throw error;
      throw createInvalidError('Failed to parse workspace configuration.', error);
    }
  };

  const withWorkspaceLock = async <T>(operation: () => Promise<T>): Promise<T> => {
    try {
      await ensureWorkspaceDir(cwd);
    } catch (error) {
      throw createIoError('Failed to prepare the workspace directory.', error);
    }

    let lockFile: FileHandle | undefined;
    let lastLockError: unknown;
    for (let attempt = 0; attempt < 100; attempt += 1) {
      try {
        lockFile = await open(lockPath, 'wx');
        break;
      } catch (error) {
        if (!hasErrorCode(error, 'EEXIST')) {
          throw createIoError('Failed to acquire the workspace lock.', error);
        }
        lastLockError = error;
        await delay(10);
      }
    }
    if (!lockFile) {
      throw createIoError(
        'Workspace configuration is busy or has a stale lock.',
        lastLockError
      );
    }

    let operationError: unknown;
    try {
      return await operation();
    } catch (error) {
      operationError = error;
      throw error;
    } finally {
      const releaseErrors: unknown[] = [];
      try {
        await lockFile.close();
      } catch (error) {
        releaseErrors.push(error);
      }
      try {
        await unlink(lockPath);
      } catch (error) {
        if (!hasErrorCode(error, 'ENOENT')) releaseErrors.push(error);
      }
      if (releaseErrors.length > 0) {
        throw createIoError(
          'Failed to release the workspace lock.',
          new AggregateError(
            operationError
              ? [operationError, ...releaseErrors]
              : releaseErrors
          )
        );
      }
    }
  };

  const prepareWorkspaceFile = async (
    workspace: Workspace,
    operation: string
  ): Promise<string> => {
    const tempPath = `${filePath}.${process.pid}.${randomUUID()}.tmp`;
    let tempFile: FileHandle | undefined;
    try {
      tempFile = await open(tempPath, 'wx');
      await tempFile.writeFile(serializeWorkspace(workspace), 'utf-8');
      await tempFile.sync();
      await tempFile.close();
      return tempPath;
    } catch (error) {
      let cause: unknown = error;
      if (tempFile) {
        try {
          await tempFile.close();
        } catch (closeError) {
          cause = new AggregateError([cause, closeError]);
        }
      }
      try {
        await unlink(tempPath);
      } catch (cleanupError) {
        if (!hasErrorCode(cleanupError, 'ENOENT')) {
          cause = new AggregateError([cause, cleanupError]);
        }
      }
      throw createIoError(`Failed to prepare ${operation}.`, cause);
    }
  };

  const publishNewWorkspace = async (workspace: Workspace): Promise<void> => {
    const tempPath = await prepareWorkspaceFile(
      workspace,
      'workspace initialization'
    );
    try {
      await link(tempPath, filePath);
    } catch (error) {
      let cause: unknown = error;
      try {
        await unlink(tempPath);
      } catch (cleanupError) {
        if (!hasErrorCode(cleanupError, 'ENOENT')) {
          cause = new AggregateError([cause, cleanupError]);
        }
      }
      if (hasErrorCode(error, 'EEXIST')) {
        throw new WorkspaceError(
          'An Orivox workspace already exists in this directory.',
          'ALREADY_INITIALIZED',
          { cause }
        );
      }
      throw createIoError('Failed to initialize workspace configuration.', cause);
    }
    try {
      await unlink(tempPath);
    } catch (error) {
      throw createIoError(
        'Workspace was initialized but its temporary file could not be removed.',
        error
      );
    }
  };

  const save = async (workspace: Workspace): Promise<void> => {
    const updated = validateWorkspace({
      ...workspace,
      updatedAt: new Date().toISOString(),
    });

    await withWorkspaceLock(async () => {
      const tempPath = await prepareWorkspaceFile(updated, 'workspace save');
      try {
        await rename(tempPath, filePath);
      } catch (error) {
        let cause: unknown = error;
        try {
          await unlink(tempPath);
        } catch (cleanupError) {
          if (!hasErrorCode(cleanupError, 'ENOENT')) {
            cause = new AggregateError([cause, cleanupError]);
          }
        }
        throw createIoError('Failed to save workspace configuration.', cause);
      }
    });
  };

  const initialize = async (name: string): Promise<Workspace> => {
    return withWorkspaceLock(async () => {
      const workspace = validateWorkspace(createDefaultWorkspace(cwd, name));
      await publishNewWorkspace(workspace);
      return workspace;
    });
  };

  const summarize = async (): Promise<WorkspaceSummary> => {
    const workspace = await load();
    return {
      initialized: workspace ? workspace.initialized : false,
      path: cwd,
      name: workspace?.name ?? null,
      exists: workspace !== null,
    };
  };

  const recover = async (name: string): Promise<WorkspaceRecoveryResult> => {
    return withWorkspaceLock(async () => {
      let existingWorkspace: Workspace | null = null;
      let invalid = false;
      try {
        existingWorkspace = await load();
      } catch (error) {
        if (!(error instanceof WorkspaceError) || error.code !== 'INVALID') {
          throw error;
        }
        invalid = true;
      }

      if (existingWorkspace) {
        return { workspace: existingWorkspace, repaired: false };
      }

      const workspace = validateWorkspace(createDefaultWorkspace(cwd, name));
      if (!invalid) {
        await publishNewWorkspace(workspace);
        return { workspace, repaired: true };
      }

      const tempPath = await prepareWorkspaceFile(
        workspace,
        'workspace recovery'
      );
      const backupPath = `${filePath}.invalid-${Date.now()}-${randomUUID()}.bak`;
      try {
        await link(filePath, backupPath);
        await rename(tempPath, filePath);
      } catch (error) {
        const cleanupErrors: unknown[] = [error];
        try {
          await unlink(tempPath);
        } catch (cleanupError) {
          if (!hasErrorCode(cleanupError, 'ENOENT')) {
            cleanupErrors.push(cleanupError);
          }
        }
        try {
          await unlink(backupPath);
        } catch (cleanupError) {
          if (!hasErrorCode(cleanupError, 'ENOENT')) {
            cleanupErrors.push(cleanupError);
          }
        }
        throw createIoError(
          'Failed to preserve and replace invalid workspace configuration.',
          new AggregateError(cleanupErrors)
        );
      }

      return { workspace, repaired: true, backupPath };
    });
  };

  return { exists, load, save, initialize, summarize, recover };
};
