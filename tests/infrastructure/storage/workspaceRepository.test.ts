import assert from 'node:assert/strict';
import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  writeFile,
} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import {
  Workspace,
  WorkspaceError,
} from '../../../src/core/knowledge/workspace.js';
import {
  getWorkspaceDir,
  getWorkspaceFilePath,
  WORKSPACE_FILE_NAME,
} from '../../../src/infrastructure/config/workspaceConfig.js';
import { createFileWorkspaceRepository } from '../../../src/infrastructure/storage/workspaceRepository.js';

const VALID_TIMESTAMP = '2024-02-29T12:34:56.789Z';
const ISO_TIMESTAMP_PATTERN =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

const withTempDirectory = async <T>(
  run: (cwd: string) => Promise<T>
): Promise<T> => {
  const cwd = await mkdtemp(path.join(os.tmpdir(), 'orivox-workspace-'));
  try {
    return await run(cwd);
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
};

const createWorkspace = (
  cwd: string,
  overrides: Partial<Workspace> = {}
): Workspace => ({
  name: 'test-workspace',
  version: '0.1.0',
  path: cwd,
  initialized: true,
  createdAt: VALID_TIMESTAMP,
  updatedAt: VALID_TIMESTAMP,
  ...overrides,
});

const writeWorkspace = async (cwd: string, contents: string): Promise<void> => {
  await mkdir(getWorkspaceDir(cwd), { recursive: true });
  await writeFile(getWorkspaceFilePath(cwd), contents, 'utf-8');
};

const rejectsWithWorkspaceCode = (
  code: WorkspaceError['code']
): ((error: unknown) => boolean) => {
  return (error: unknown): boolean => {
    assert.ok(error instanceof WorkspaceError);
    assert.equal(error.code, code);
    return true;
  };
};

test('initializes, loads, summarizes, and atomically saves a workspace', async () => {
  await withTempDirectory(async (cwd) => {
    const repository = createFileWorkspaceRepository(cwd);

    assert.equal(await repository.exists(), false);
    assert.equal(await repository.load(), null);

    const initialized = await repository.initialize('sample-project');
    assert.equal(initialized.name, 'sample-project');
    assert.equal(initialized.path, cwd);
    assert.equal(initialized.initialized, true);
    assert.match(initialized.createdAt, ISO_TIMESTAMP_PATTERN);
    assert.equal(initialized.updatedAt, initialized.createdAt);
    assert.deepEqual(await repository.load(), initialized);
    assert.deepEqual(await repository.summarize(), {
      initialized: true,
      path: cwd,
      name: 'sample-project',
      exists: true,
    });

    const update = {
      ...initialized,
      name: 'renamed-project',
      updatedAt: '2000-01-01T00:00:00.000Z',
    };
    await repository.save(update);

    const saved = await repository.load();
    assert.ok(saved);
    assert.equal(saved.name, 'renamed-project');
    assert.equal(saved.createdAt, initialized.createdAt);
    assert.notEqual(saved.updatedAt, update.updatedAt);
    assert.match(saved.updatedAt, ISO_TIMESTAMP_PATTERN);
    assert.equal(update.updatedAt, '2000-01-01T00:00:00.000Z');
    assert.deepEqual(await readdir(getWorkspaceDir(cwd)), [WORKSPACE_FILE_NAME]);
  });
});

test('duplicate initialization reports ALREADY_INITIALIZED without changing data', async () => {
  await withTempDirectory(async (cwd) => {
    const repository = createFileWorkspaceRepository(cwd);
    await repository.initialize('first-project');
    const before = await readFile(getWorkspaceFilePath(cwd), 'utf-8');

    await assert.rejects(
      () => repository.initialize('second-project'),
      (error: unknown): boolean => {
        assert.ok(error instanceof WorkspaceError);
        assert.equal(error.code, 'ALREADY_INITIALIZED');
        assert.equal(
          (error.cause as NodeJS.ErrnoException | undefined)?.code,
          'EEXIST'
        );
        return true;
      }
    );

    assert.equal(await readFile(getWorkspaceFilePath(cwd), 'utf-8'), before);
  });
});

test('concurrent initialization allows exactly one exclusive creator', async () => {
  await withTempDirectory(async (cwd) => {
    const firstRepository = createFileWorkspaceRepository(cwd);
    const secondRepository = createFileWorkspaceRepository(cwd);
    const results = await Promise.allSettled([
      firstRepository.initialize('first-project'),
      secondRepository.initialize('second-project'),
    ]);

    assert.equal(
      results.filter((result) => result.status === 'fulfilled').length,
      1
    );
    assert.equal(
      results.filter((result) => result.status === 'rejected').length,
      1
    );

    const fulfilled = results.find((result) => result.status === 'fulfilled');
    const rejected = results.find((result) => result.status === 'rejected');
    assert.ok(fulfilled && fulfilled.status === 'fulfilled');
    assert.ok(rejected && rejected.status === 'rejected');
    assert.ok(rejected.reason instanceof WorkspaceError);
    assert.equal(rejected.reason.code, 'ALREADY_INITIALIZED');

    const loaded = await firstRepository.load();
    assert.ok(loaded);
    assert.equal(loaded.name, fulfilled.value.name);
  });
});

test('corrupt workspace data is reported and never replaced by initialize', async () => {
  await withTempDirectory(async (cwd) => {
    const repository = createFileWorkspaceRepository(cwd);
    const corruptContents = '{ definitely not valid JSON';
    await writeWorkspace(cwd, corruptContents);

    await assert.rejects(
      () => repository.load(),
      (error: unknown): boolean => {
        assert.ok(error instanceof WorkspaceError);
        assert.equal(error.code, 'INVALID');
        assert.ok(error.cause instanceof SyntaxError);
        return true;
      }
    );
    await assert.rejects(
      () => repository.initialize('replacement'),
      rejectsWithWorkspaceCode('ALREADY_INITIALIZED')
    );
    assert.equal(
      await readFile(getWorkspaceFilePath(cwd), 'utf-8'),
      corruptContents
    );
  });
});

test('an uninitialized workspace file is never replaced by initialize', async () => {
  await withTempDirectory(async (cwd) => {
    const repository = createFileWorkspaceRepository(cwd);
    const contents = `${JSON.stringify(
      createWorkspace(cwd, { initialized: false, name: 'reserved' }),
      null,
      2
    )}\n`;
    await writeWorkspace(cwd, contents);

    const loaded = await repository.load();
    assert.ok(loaded);
    assert.equal(loaded.initialized, false);
    await assert.rejects(
      () => repository.initialize('replacement'),
      rejectsWithWorkspaceCode('ALREADY_INITIALIZED')
    );
    assert.equal(await readFile(getWorkspaceFilePath(cwd), 'utf-8'), contents);
  });
});

test('load strictly validates every required workspace field and timestamp', async (t) => {
  await withTempDirectory(async (cwd) => {
    const repository = createFileWorkspaceRepository(cwd);
    await mkdir(getWorkspaceDir(cwd), { recursive: true });

    const valid: Record<string, unknown> = { ...createWorkspace(cwd) };
    const invalidCases: Array<{
      label: string;
      data: Record<string, unknown>;
    }> = [];

    for (const field of [
      'name',
      'version',
      'path',
      'initialized',
      'createdAt',
      'updatedAt',
    ]) {
      const data = { ...valid };
      delete data[field];
      invalidCases.push({ label: `missing ${field}`, data });
    }

    for (const field of ['name', 'version', 'path']) {
      invalidCases.push(
        { label: `empty ${field}`, data: { ...valid, [field]: '' } },
        { label: `blank ${field}`, data: { ...valid, [field]: '   ' } },
        { label: `non-string ${field}`, data: { ...valid, [field]: 42 } }
      );
    }

    invalidCases.push(
      {
        label: 'non-boolean initialized',
        data: { ...valid, initialized: 'true' },
      },
      {
        label: 'malformed createdAt',
        data: { ...valid, createdAt: 'not-a-date' },
      },
      {
        label: 'malformed updatedAt',
        data: { ...valid, updatedAt: 'not-a-date' },
      },
      {
        label: 'impossible non-leap date',
        data: { ...valid, createdAt: '2023-02-29T12:34:56.789Z' },
      },
      {
        label: 'impossible day',
        data: { ...valid, createdAt: '2024-02-30T12:34:56.789Z' },
      },
      {
        label: 'impossible month',
        data: { ...valid, createdAt: '2024-13-01T12:34:56.789Z' },
      },
      {
        label: 'impossible hour',
        data: { ...valid, createdAt: '2024-01-01T24:00:00.000Z' },
      },
      {
        label: 'missing timestamp milliseconds',
        data: { ...valid, createdAt: '2024-01-01T00:00:00Z' },
      },
      {
        label: 'non-canonical timestamp offset',
        data: { ...valid, createdAt: '2024-01-01T00:00:00.000+00:00' },
      }
    );

    for (const { label, data } of invalidCases) {
      await t.test(label, async () => {
        await writeFile(
          getWorkspaceFilePath(cwd),
          `${JSON.stringify(data)}\n`,
          'utf-8'
        );
        await assert.rejects(
          () => repository.load(),
          rejectsWithWorkspaceCode('INVALID')
        );
      });
    }

    await writeFile(
      getWorkspaceFilePath(cwd),
      `${JSON.stringify(valid)}\n`,
      'utf-8'
    );
    assert.deepEqual(await repository.load(), valid);
  });
});

test('exists surfaces non-ENOENT path failures with their cause', async () => {
  await withTempDirectory(async (cwd) => {
    await writeFile(getWorkspaceDir(cwd), 'blocks the workspace directory');
    const repository = createFileWorkspaceRepository(cwd);

    await assert.rejects(
      () => repository.exists(),
      (error: unknown): boolean => {
        assert.ok(error instanceof WorkspaceError);
        assert.equal(error.code, 'IO');
        assert.match(error.message, /failed to check workspace configuration/i);
        const cause = error.cause as NodeJS.ErrnoException | undefined;
        assert.ok(cause);
        assert.notEqual(cause.code, 'ENOENT');
        assert.equal(cause.code, 'ENOTDIR');
        return true;
      }
    );
  });
});

test('failed atomic save removes only its temporary file', async () => {
  await withTempDirectory(async (cwd) => {
    const workspacePath = getWorkspaceFilePath(cwd);
    await mkdir(workspacePath, { recursive: true });
    const markerPath = path.join(workspacePath, 'user-data.txt');
    await writeFile(markerPath, 'preserve me', 'utf-8');
    const repository = createFileWorkspaceRepository(cwd);

    await assert.rejects(
      () => repository.save(createWorkspace(cwd)),
      rejectsWithWorkspaceCode('IO')
    );

    assert.equal(await readFile(markerPath, 'utf-8'), 'preserve me');
    assert.deepEqual(await readdir(getWorkspaceDir(cwd)), [WORKSPACE_FILE_NAME]);
  });
});

test('workspace recovery creates missing configuration explicitly', async () => {
  await withTempDirectory(async (cwd) => {
    const repository = createFileWorkspaceRepository(cwd);
    assert(repository.recover);

    const recovered = await repository.recover('recovered-workspace');

    assert.equal(recovered.repaired, true);
    assert.equal(recovered.backupPath, undefined);
    assert.equal(recovered.workspace.name, 'recovered-workspace');
    assert.equal((await repository.load())?.initialized, true);
  });
});

test('workspace recovery preserves invalid configuration in a backup', async () => {
  await withTempDirectory(async (cwd) => {
    await mkdir(getWorkspaceDir(cwd));
    const workspacePath = getWorkspaceFilePath(cwd);
    await writeFile(workspacePath, '{ invalid json', 'utf-8');
    const repository = createFileWorkspaceRepository(cwd);
    assert(repository.recover);

    const recovered = await repository.recover('recovered-workspace');

    assert.equal(recovered.repaired, true);
    assert(recovered.backupPath);
    assert.equal(await readFile(recovered.backupPath, 'utf-8'), '{ invalid json');
    assert.equal((await repository.load())?.name, 'recovered-workspace');
  });
});

test('workspace recovery preserves valid uninitialized configuration', async () => {
  await withTempDirectory(async (cwd) => {
    const contents = `${JSON.stringify(
      createWorkspace(cwd, { initialized: false, name: 'reserved' }),
      null,
      2
    )}\n`;
    await writeWorkspace(cwd, contents);
    const repository = createFileWorkspaceRepository(cwd);
    const recover = repository.recover;
    assert(recover);

    const result = await recover('replacement');

    assert.equal(result.repaired, false);
    assert.equal(result.workspace.name, 'reserved');
    assert.equal(await readFile(getWorkspaceFilePath(cwd), 'utf-8'), contents);
    assert.deepEqual(await readdir(getWorkspaceDir(cwd)), [WORKSPACE_FILE_NAME]);
  });
});

test('concurrent recovery attempts serialize without overwriting valid output', async () => {
  await withTempDirectory(async (cwd) => {
    await writeWorkspace(cwd, '{ invalid json');
    const first = createFileWorkspaceRepository(cwd);
    const second = createFileWorkspaceRepository(cwd);
    assert(first.recover);
    assert(second.recover);

    const results = await Promise.all([
      first.recover('first-recovery'),
      second.recover('second-recovery'),
    ]);
    const repaired = results.filter((result) => result.repaired);
    const unchanged = results.filter((result) => !result.repaired);
    const loaded = await first.load();

    assert.equal(repaired.length, 1);
    assert.equal(unchanged.length, 1);
    assert(loaded);
    assert.equal(loaded.name, repaired[0].workspace.name);
    assert.equal(unchanged[0].workspace.name, loaded.name);
    assert.equal(
      (await readdir(getWorkspaceDir(cwd))).filter((entry) =>
        entry.endsWith('.bak')
      ).length,
      1
    );
  });
});

test('workspace recovery does not replace data after an operational read failure', async () => {
  await withTempDirectory(async (cwd) => {
    const workspacePath = getWorkspaceFilePath(cwd);
    await mkdir(workspacePath, { recursive: true });
    const markerPath = path.join(workspacePath, 'user-data.txt');
    await writeFile(markerPath, 'preserve me', 'utf-8');
    const repository = createFileWorkspaceRepository(cwd);
    const recover = repository.recover;
    assert(recover);

    await assert.rejects(
      () => recover('replacement'),
      rejectsWithWorkspaceCode('IO')
    );

    assert.equal(await readFile(markerPath, 'utf-8'), 'preserve me');
    assert.deepEqual(await readdir(getWorkspaceDir(cwd)), [WORKSPACE_FILE_NAME]);
  });
});

test('workspace validation rejects unknown configuration fields', async () => {
  await withTempDirectory(async (cwd) => {
    await mkdir(getWorkspaceDir(cwd));
    await writeFile(
      getWorkspaceFilePath(cwd),
      `${JSON.stringify({ ...createWorkspace(cwd), unexpected: true })}\n`,
      'utf-8'
    );

    await assert.rejects(
      () => createFileWorkspaceRepository(cwd).load(),
      rejectsWithWorkspaceCode('INVALID')
    );
  });
});
