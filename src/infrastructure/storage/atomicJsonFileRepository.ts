import { randomUUID } from 'node:crypto';
import {
  mkdir,
  open,
  readFile,
  rename,
  unlink,
  type FileHandle,
} from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

interface AtomicJsonFileRepository<T> {
  load(): Promise<T | null>;
  save(value: T): Promise<void>;
  clear(): Promise<boolean>;
}

interface AtomicJsonFileRepositoryOptions<T> {
  filePath: string;
  label: string;
  validate(value: unknown): T;
  maximumBytes?: number;
}

const LOCK_ATTEMPTS = 100;
const LOCK_RETRY_DELAY_MS = 10;

const hasErrorCode = (error: unknown, code: string): boolean => {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === code
  );
};

const createStorageError = (message: string, cause: unknown): Error => {
  const error = new Error(message, { cause });
  error.name = 'RequirementsRepositoryError';
  return error;
};

const createStoredDataError = (label: string): Error => {
  const error = new Error(
    `Stored ${label} is malformed or uses an unsupported schema version.`
  );
  error.name = 'RequirementsRepositoryError';
  return error;
};

export const createAtomicJsonFileRepository = <T>(
  options: AtomicJsonFileRepositoryOptions<T>
): AtomicJsonFileRepository<T> => {
  const { filePath, label, validate, maximumBytes = 8 * 1024 * 1024 } = options;
  const directoryPath = path.dirname(filePath);
  const lockPath = `${filePath}.lock`;

  const load = async (): Promise<T | null> => {
    let raw: string;
    try {
      raw = await readFile(filePath, 'utf-8');
    } catch (error) {
      if (hasErrorCode(error, 'ENOENT')) return null;
      throw createStorageError(`Failed to read stored ${label}.`, error);
    }

    try {
      if (new TextEncoder().encode(raw).byteLength > maximumBytes) {
        throw createStoredDataError(label);
      }
      return validate(JSON.parse(raw) as unknown);
    } catch {
      throw createStoredDataError(label);
    }
  };

  const withLock = async <R>(operation: () => Promise<R>): Promise<R> => {
    try {
      await mkdir(directoryPath, { recursive: true });
    } catch (error) {
      throw createStorageError(
        `Failed to prepare the directory for ${label}.`,
        error
      );
    }

    let lockFile: FileHandle | undefined;
    let lastLockError: unknown;
    for (let attempt = 0; attempt < LOCK_ATTEMPTS; attempt += 1) {
      try {
        lockFile = await open(lockPath, 'wx', 0o600);
        break;
      } catch (error) {
        if (!hasErrorCode(error, 'EEXIST')) {
          throw createStorageError(`Failed to acquire the ${label} lock.`, error);
        }
        lastLockError = error;
        await delay(LOCK_RETRY_DELAY_MS);
      }
    }
    if (!lockFile) {
      throw createStorageError(
        `Stored ${label} is busy or has a stale lock.`,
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
        throw createStorageError(
          `Failed to release the ${label} lock.`,
          new AggregateError(
            operationError
              ? [operationError, ...releaseErrors]
              : releaseErrors
          )
        );
      }
    }
  };

  const save = async (value: T): Promise<void> => {
    const validated = validate(value);
    const serialized = `${JSON.stringify(validated, null, 2)}\n`;
    if (new TextEncoder().encode(serialized).byteLength > maximumBytes) {
      throw createStorageError(
        `Stored ${label} exceeds the ${maximumBytes}-byte limit.`,
        undefined
      );
    }

    await withLock(async () => {
      const tempPath = `${filePath}.${process.pid}.${randomUUID()}.tmp`;
      let tempFile: FileHandle | undefined;
      try {
        tempFile = await open(tempPath, 'wx', 0o600);
        await tempFile.writeFile(serialized, 'utf-8');
        await tempFile.sync();
        await tempFile.close();
        tempFile = undefined;
        await rename(tempPath, filePath);
      } catch (error) {
        const cleanupErrors: unknown[] = [error];
        if (tempFile) {
          try {
            await tempFile.close();
          } catch (closeError) {
            cleanupErrors.push(closeError);
          }
        }
        try {
          await unlink(tempPath);
        } catch (cleanupError) {
          if (!hasErrorCode(cleanupError, 'ENOENT')) {
            cleanupErrors.push(cleanupError);
          }
        }
        throw createStorageError(
          `Failed to save ${label}.`,
          new AggregateError(cleanupErrors)
        );
      }
    });
  };

  const clear = async (): Promise<boolean> => {
    return withLock(async () => {
      try {
        await unlink(filePath);
        return true;
      } catch (error) {
        if (hasErrorCode(error, 'ENOENT')) return false;
        throw createStorageError(`Failed to clear stored ${label}.`, error);
      }
    });
  };

  return { load, save, clear };
};
