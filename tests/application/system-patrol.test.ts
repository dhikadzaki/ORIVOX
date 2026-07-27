import assert from 'node:assert';
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, describe, it } from 'node:test';

import { COMMAND_NAMES } from '../../src/cli/commands/index.js';
import { PatrolRequest } from '../../src/application/health/system-patrol.js';
import { WorkspaceRepository } from '../../src/application/ports/workspace-repository.js';
import { WorkspaceError } from '../../src/core/knowledge/workspace.js';
import { ReasoningProvider } from '../../src/core/reasoning/engine.js';
import { createBundledKnowledgePackageSource } from '../../src/core/brain/index.js';
import { createSystemPatrol } from '../../src/infrastructure/health/system-patrol.js';
import { createNoopProvider } from '../../src/infrastructure/providers/noopProvider.js';
import { createFileWorkspaceRepository } from '../../src/infrastructure/storage/workspaceRepository.js';

const temporaryDirectories: string[] = [];

const createTemporaryDirectory = async (): Promise<string> => {
  const directory = await mkdtemp(path.join(tmpdir(), 'orivox-patrol-'));
  temporaryDirectories.push(directory);
  return directory;
};

afterEach(async () => {
  await Promise.all(
    temporaryDirectories.splice(0).map((directory) =>
      rm(directory, { recursive: true, force: true })
    )
  );
});

const createPatrol = (
  cwd: string,
  provider: ReasoningProvider = createNoopProvider(),
  packageRoot = process.cwd()
) =>
  createSystemPatrol({
    cwd,
    version: '0.1.0',
    packageRoot,
    workspaceRepository: createFileWorkspaceRepository(cwd),
    provider,
    commandNames: COMMAND_NAMES,
  });

describe('system patrol', () => {
  it('reports every startup and doctor subsystem independently', async () => {
    const cwd = await createTemporaryDirectory();
    await createFileWorkspaceRepository(cwd).initialize('patrol-test');

    const report = await createPatrol(cwd).inspect({ mode: 'doctor' });
    const ids = new Set(report.checks.map((check) => check.id));

    for (const expected of [
      'workspace',
      'brain',
      'knowledge',
      'registry',
      'repository',
      'packages',
      'provider',
      'storage',
      'configuration',
      'filesystem',
      'versions',
      'dependencies',
      'project-structure',
      'build',
      'imports',
      'cli',
    ] as const) {
      assert(ids.has(expected), `Missing health check '${expected}'.`);
    }
    assert(!report.checks.some((check) => check.status === 'FAIL'));
    assert.strictEqual(
      report.checks.find((check) => check.id === 'provider')?.status,
      'WARNING'
    );
  });

  it('repairs a missing workspace only when explicitly requested', async () => {
    const cwd = await createTemporaryDirectory();
    const repository = createFileWorkspaceRepository(cwd);
    const patrol = createPatrol(cwd);

    const before = await patrol.inspect({ mode: 'startup' });
    assert.strictEqual(
      before.checks.find((check) => check.id === 'workspace')?.status,
      'WARNING'
    );
    assert.strictEqual(await repository.exists(), false);

    const ignored = await patrol.inspect({
      mode: 'startup',
      repair: true,
    } as unknown as PatrolRequest);
    assert.strictEqual(
      ignored.checks.find((check) => check.id === 'workspace')?.status,
      'WARNING'
    );
    assert.strictEqual(await repository.exists(), false);

    const repaired = await patrol.inspect({ mode: 'doctor', repair: true });
    const workspace = repaired.checks.find((check) => check.id === 'workspace');
    assert.strictEqual(workspace?.status, 'PASS');
    assert.strictEqual(workspace?.repaired, true);
    assert.strictEqual((await repository.load())?.initialized, true);
  });

  it('preserves and replaces invalid workspace configuration during recovery', async () => {
    const cwd = await createTemporaryDirectory();
    const workspaceDirectory = path.join(cwd, '.orivox');
    await mkdir(workspaceDirectory);
    await writeFile(
      path.join(workspaceDirectory, 'workspace.json'),
      '{ invalid json',
      'utf-8'
    );

    const report = await createPatrol(cwd).inspect({
      mode: 'doctor',
      repair: true,
    });
    const workspace = report.checks.find((check) => check.id === 'workspace');
    const entries = await readdir(workspaceDirectory);

    assert.strictEqual(workspace?.status, 'PASS');
    assert.strictEqual(workspace?.repaired, true);
    assert(entries.some((entry) => entry.startsWith('workspace.json.invalid-')));
    assert.strictEqual(
      (await createFileWorkspaceRepository(cwd).load())?.initialized,
      true
    );
  });

  it('reports a failed workspace repair once and continues doctor checks', async () => {
    const cwd = await createTemporaryDirectory();
    let recoveryAttempts = 0;
    const repository: WorkspaceRepository = {
      exists: async () => true,
      load: async () => {
        throw new WorkspaceError('Invalid configuration.', 'INVALID');
      },
      save: async () => undefined,
      initialize: async () => {
        throw new Error('not used');
      },
      summarize: async () => {
        throw new WorkspaceError('Invalid configuration.', 'INVALID');
      },
      recover: async () => {
        recoveryAttempts += 1;
        throw new WorkspaceError('Disk is read-only.', 'IO');
      },
    };
    const patrol = createSystemPatrol({
      cwd,
      version: '0.1.0',
      packageRoot: process.cwd(),
      workspaceRepository: repository,
      provider: createNoopProvider(),
      commandNames: COMMAND_NAMES,
    });

    const report = await patrol.inspect({ mode: 'doctor', repair: true });

    assert.strictEqual(recoveryAttempts, 1);
    assert.strictEqual(report.status, 'FAIL');
    assert.strictEqual(
      report.checks.find((check) => check.id === 'workspace')?.status,
      'FAIL'
    );
    assert(report.checks.some((check) => check.id === 'cli'));
  });

  it('reports an invalid provider contract without suppressing other checks', async () => {
    const cwd = await createTemporaryDirectory();
    const provider = {
      name: 'broken',
      isAvailable: () => true,
    } as unknown as ReasoningProvider;

    const report = await createPatrol(cwd, provider).inspect({ mode: 'startup' });

    assert.strictEqual(report.status, 'FAIL');
    assert.strictEqual(
      report.checks.find((check) => check.id === 'provider')?.status,
      'FAIL'
    );
    assert(
      report.checks.some(
        (check) => check.id === 'knowledge' && check.status === 'PASS'
      )
    );
  });

  it('never invokes provider network checks during startup or doctor', async () => {
    const cwd = await createTemporaryDirectory();
    let networkChecks = 0;
    const provider: ReasoningProvider = {
      name: 'local-status',
      isAvailable: () => true,
      healthCheck: async () => {
        networkChecks += 1;
        throw new Error('must not run');
      },
      testConnection: async () => {
        networkChecks += 1;
        throw new Error('must not run');
      },
      analyze: async () => ({ result: 'x', provider: 'local-status', meta: {} }),
    };

    const startup = await createPatrol(cwd, provider).inspect({ mode: 'startup' });
    const doctor = await createPatrol(cwd, provider).inspect({ mode: 'doctor' });
    assert.equal(networkChecks, 0);
    assert.equal(startup.checks.find((check) => check.id === 'provider')?.status, 'PASS');
    assert.equal(doctor.checks.find((check) => check.id === 'provider')?.status, 'PASS');
  });

  it('reports missing runtime files with an actionable filesystem failure', async () => {
    const cwd = await createTemporaryDirectory();
    const packageRoot = await createTemporaryDirectory();

    const report = await createPatrol(
      cwd,
      createNoopProvider(),
      packageRoot
    ).inspect({ mode: 'startup' });
    const filesystem = report.checks.find((check) => check.id === 'filesystem');

    assert.strictEqual(filesystem?.status, 'FAIL');
    assert(filesystem?.message.includes('Required files are missing'));
  });

  it('reports missing knowledge assets without aborting patrol', async () => {
    const cwd = await createTemporaryDirectory();
    const missingRoot = await createTemporaryDirectory();
    const report = await createSystemPatrol({
      cwd,
      version: '0.1.0',
      packageRoot: process.cwd(),
      workspaceRepository: createFileWorkspaceRepository(cwd),
      provider: createNoopProvider(),
      commandNames: COMMAND_NAMES,
      packageSource: createBundledKnowledgePackageSource(
        pathToFileURL(`${missingRoot}${path.sep}`)
      ),
    }).inspect({ mode: 'startup' });

    assert.strictEqual(
      report.checks.find((check) => check.id === 'knowledge')?.status,
      'FAIL'
    );
    assert(report.checks.some((check) => check.id === 'storage'));
  });

  it('detects unresolved side-effect-only imports', async () => {
    const cwd = await createTemporaryDirectory();
    const packageRoot = await createTemporaryDirectory();
    const emittedRoot = path.join(packageRoot, 'dist', 'src');
    await mkdir(emittedRoot, { recursive: true });
    await writeFile(
      path.join(packageRoot, 'package.json'),
      JSON.stringify({ name: 'orivox', version: '0.1.0' }),
      'utf-8'
    );
    await writeFile(
      path.join(emittedRoot, 'index.js'),
      "import './missing.js';\n",
      'utf-8'
    );
    await mkdir(path.join(emittedRoot, 'missing.js'));

    const report = await createPatrol(
      cwd,
      createNoopProvider(),
      packageRoot
    ).inspect({ mode: 'doctor' });
    const imports = report.checks.find((check) => check.id === 'imports');

    assert.strictEqual(imports?.status, 'FAIL');
    assert(imports?.message.includes("./missing.js"));
  });

  it('reports missing output for an individual source file', async () => {
    const cwd = await createTemporaryDirectory();
    const packageRoot = await createTemporaryDirectory();
    await mkdir(path.join(packageRoot, 'src'), { recursive: true });
    await mkdir(path.join(packageRoot, 'dist', 'src'), { recursive: true });
    await writeFile(
      path.join(packageRoot, 'package.json'),
      JSON.stringify({ name: 'orivox', version: '0.1.0' }),
      'utf-8'
    );
    await writeFile(path.join(packageRoot, 'src', 'index.ts'), '', 'utf-8');
    await writeFile(path.join(packageRoot, 'src', 'missing.ts'), '', 'utf-8');
    await writeFile(path.join(packageRoot, 'dist', 'src', 'index.js'), '', 'utf-8');

    const report = await createPatrol(
      cwd,
      createNoopProvider(),
      packageRoot
    ).inspect({ mode: 'doctor' });
    const build = report.checks.find((check) => check.id === 'build');

    assert.strictEqual(build?.status, 'WARNING');
    assert(build?.details?.some((detail) => detail.includes('missing.ts')));
  });
});
