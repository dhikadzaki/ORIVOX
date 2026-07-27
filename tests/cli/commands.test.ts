import assert from 'node:assert';
import { mkdtemp, rm, symlink } from 'node:fs/promises';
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

const runCli = (cwd: string, args: string[]) =>
  spawnSync(process.execPath, [entry, ...args], {
    cwd,
    encoding: 'utf-8',
    timeout: 30_000,
    env: { ...process.env, NO_COLOR: '1' },
  });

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
});
