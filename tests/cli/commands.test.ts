import assert from 'node:assert';
import {
  mkdir,
  mkdtemp,
  readFile,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { afterEach, describe, it } from 'node:test';

const entry = path.join(process.cwd(), 'dist', 'src', 'index.js');
const temporaryDirectories: string[] = [];

const createTemporaryDirectory = async (): Promise<string> => {
  const directory = await mkdtemp(path.join(tmpdir(), 'orivox-cli-'));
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

const runCli = (
  cwd: string,
  args: string[],
  environment: NodeJS.ProcessEnv = {}
) => {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    NO_COLOR: '1',
    ...environment,
  };
  delete env.OPENAI_API_KEY;
  delete env.ORIVOX_PROVIDER;
  delete env.ORIVOX_MODEL;
  delete env.OLLAMA_HOST;
  Object.assign(env, environment);
  return spawnSync(process.execPath, [entry, ...args], {
    cwd,
    encoding: 'utf-8',
    timeout: 30_000,
    env,
  });
};

describe('CLI reliability', () => {
  it('runs startup patrol before normal commands', async () => {
    const cwd = await createTemporaryDirectory();
    const result = runCli(cwd, ['help']);

    assert.strictEqual(result.status, 0, result.stderr);
    assert(result.stdout.includes('Startup Health'));
    assert(result.stdout.includes('Workspace: Not initialized.'));
    assert(result.stdout.includes('Brain: All Brain modules composed.'));
    assert(result.stdout.includes('Available commands'));
    assert(result.stdout.includes('orivox doctor [--repair]'));
  });

  it('returns usage exit codes for invalid commands and arguments', async () => {
    const cwd = await createTemporaryDirectory();

    const unknown = runCli(cwd, ['typo']);
    assert.strictEqual(unknown.status, 2);
    assert(unknown.stderr.includes('Unknown command: typo'));

    const scope = runCli(cwd, ['scope']);
    assert.strictEqual(scope.status, 2);

    const architect = runCli(cwd, [
      'architect',
      'recommend',
      '--team-size=bogus',
    ]);
    assert.strictEqual(architect.status, 2);
    assert(architect.stderr.includes("Invalid value 'bogus'"));

    for (const args of [
      ['help', '--bogus'],
      ['status', '--bogus'],
      ['identity', 'extra'],
      ['init', '--bogus'],
      ['init', 'name', 'extra'],
    ]) {
      const invalid = runCli(cwd, args);
      assert.strictEqual(invalid.status, 2, `${args.join(' ')}\n${invalid.stderr}`);
    }
  });

  it('supports separated architecture flags and rejects unknown flags', async () => {
    const cwd = await createTemporaryDirectory();
    const valid = runCli(cwd, [
      'architect',
      'recommend',
      '--team-size',
      'small',
    ]);
    assert.strictEqual(valid.status, 0, valid.stderr);
    assert(valid.stdout.includes('Architecture Recommendation'));

    const invalid = runCli(cwd, [
      'architect',
      'recommend',
      '--unsupported=value',
    ]);
    assert.strictEqual(invalid.status, 2);
    assert(invalid.stderr.includes("Unknown flag '--unsupported'"));
  });

  it('doctor repairs a missing workspace without deleting data', async () => {
    const cwd = await createTemporaryDirectory();
    const result = runCli(cwd, ['doctor', '--repair']);

    assert.strictEqual(result.status, 0, result.stderr);
    assert(result.stdout.includes('ORIVOX Doctor'));
    assert(result.stdout.includes('Workspace: Workspace created. (repaired)'));

    const status = runCli(cwd, ['status']);
    assert.strictEqual(status.status, 0, status.stderr);
    assert(status.stdout.includes('Workspace: orivox-cli-'));
  });

  it('exports a side-effect-free main function', () => {
    const moduleUrl = pathToFileURL(entry).href;
    const imported = spawnSync(
      process.execPath,
      [
        '--input-type=module',
        '--eval',
        `const module = await import(${JSON.stringify(moduleUrl)}); process.stdout.write(Object.keys(module).join(','));`,
      ],
      { encoding: 'utf-8', timeout: 30_000, env: { ...process.env, NO_COLOR: '1' } }
    );

    assert.strictEqual(imported.status, 0, imported.stderr);
    assert.strictEqual(imported.stdout, 'main');
  });

  it('runs when the executable entry point is a symlink', async () => {
    const cwd = await createTemporaryDirectory();
    const linkedEntry = path.join(cwd, 'orivox');
    await symlink(entry, linkedEntry);

    const result = spawnSync(process.execPath, [linkedEntry, '--help'], {
      cwd,
      encoding: 'utf-8',
      timeout: 30_000,
      env: { ...process.env, NO_COLOR: '1' },
    });

    assert.strictEqual(result.status, 0, result.stderr);
    assert(result.stdout.includes('Available commands'));
  });

  it('lists providers and reports local status without network access', async () => {
    const cwd = await createTemporaryDirectory();
    const listed = runCli(cwd, ['provider', 'list']);
    assert.strictEqual(listed.status, 0, listed.stderr);
    assert(listed.stdout.includes('noop (selected)'));
    assert(listed.stdout.includes('openai'));
    assert(listed.stdout.includes('ollama'));

    const status = runCli(cwd, ['provider', 'status']);
    assert.strictEqual(status.status, 0, status.stderr);
    assert(status.stdout.includes('Selected provider: noop'));
    assert(status.stdout.includes('Connectivity: not-tested'));

    const tested = runCli(cwd, ['provider', 'test']);
    assert.strictEqual(tested.status, 1);
    assert(tested.stdout.includes('deterministic reasoning remains available'));
  });

  it('uses a temporary CLI provider override without modifying workspace config', async () => {
    const cwd = await createTemporaryDirectory();
    const workspaceDirectory = path.join(cwd, '.orivox');
    const workspacePath = path.join(workspaceDirectory, 'workspace.json');
    const original = `${JSON.stringify(
      {
        name: 'cli-override',
        version: '0.1.0',
        path: cwd,
        initialized: true,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        provider: { name: 'openai', model: 'workspace-model' },
      },
      null,
      2
    )}\n`;
    await mkdir(workspaceDirectory);
    await writeFile(workspacePath, original, 'utf-8');

    const result = runCli(cwd, [
      '--provider',
      'ollama',
      'provider',
      'status',
    ]);
    assert.strictEqual(result.status, 0, result.stderr);
    assert(result.stdout.includes('Selected provider: ollama'));
    assert(result.stdout.includes('Selection source: cli'));
    assert(result.stdout.includes('Model: llama3.2'));
    assert.strictEqual(
      await readFile(workspacePath, 'utf-8'),
      original
    );
  });

  it('reports provider credentials safely in doctor without probing externally', async () => {
    const cwd = await createTemporaryDirectory();
    const secret = 'sk-super-secret-value-123456';
    const result = runCli(cwd, ['doctor'], {
      ORIVOX_PROVIDER: 'openai',
      ORIVOX_MODEL: 'gpt-doctor-test',
      OPENAI_API_KEY: secret,
    });

    assert.strictEqual(result.status, 0, result.stderr);
    assert(result.stdout.includes('openai is configured; connectivity was not tested'));
    assert(result.stdout.includes('Model: gpt-doctor-test'));
    assert(result.stdout.includes('Credentials: present'));
    assert(!result.stdout.includes(secret));
    assert(!result.stderr.includes(secret));
  });

  it('rejects malformed global provider options as usage errors', async () => {
    const cwd = await createTemporaryDirectory();
    const result = runCli(cwd, ['--provider', '--debug', 'status']);
    assert.strictEqual(result.status, 2);
    assert(result.stderr.includes('--provider option requires'));
  });
});
