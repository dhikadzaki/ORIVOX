import {
  access,
  mkdir,
  mkdtemp,
  readdir,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const projectRoot = fileURLToPath(new URL('..', import.meta.url));
const temporaryRoot = await mkdtemp(path.join(tmpdir(), 'orivox-package-'));
const packDirectory = path.join(temporaryRoot, 'pack');
const installDirectory = path.join(temporaryRoot, 'install');
const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';

const run = (command, args, cwd) => {
  const result = spawnSync(command, args, {
    cwd,
    encoding: 'utf-8',
    shell: process.platform === 'win32',
    timeout: 120_000,
  });

  if (result.error || result.signal || result.status !== 0) {
    const output = [result.stdout, result.stderr].filter(Boolean).join('\n');
    throw new Error(
      `Command failed: ${command} ${args.join(' ')}${result.signal ? ` (${result.signal})` : ''}\n${output}`,
      { cause: result.error }
    );
  }

  return result;
};

const exists = async (filePath) => {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
};

try {
  await mkdir(packDirectory);
  await mkdir(installDirectory);

  run(
    npmCommand,
    ['pack', '--silent', '--pack-destination', packDirectory],
    projectRoot
  );

  const tarballName = (await readdir(packDirectory)).find((name) =>
    name.endsWith('.tgz')
  );
  if (!tarballName) throw new Error('npm pack did not create a tarball.');

  const tarballPath = path.join(packDirectory, tarballName);
  await writeFile(
    path.join(installDirectory, 'package.json'),
    JSON.stringify({ private: true }, null, 2) + '\n',
    'utf-8'
  );

  run(
    npmCommand,
    ['install', '--ignore-scripts', '--no-audit', '--no-fund', tarballPath],
    installDirectory
  );

  const installedRoot = path.join(
    installDirectory,
    'node_modules',
    'orivox'
  );
  const requiredFiles = [
    'package.json',
    'LICENSE',
    'README.md',
    path.join('dist', 'data', 'knowledge', 'catalog', 'taxonomy.json'),
    path.join('dist', 'data', 'knowledge', 'catalog', 'work-queue.json'),
    path.join('dist', 'data', 'knowledge', 'manifests', 'catalog.json'),
    path.join(
      'dist',
      'data',
      'knowledge',
      'packages',
      'architecture-foundations',
      'manifest.json'
    ),
    path.join(
      'dist',
      'data',
      'knowledge',
      'packages',
      'architecture-foundations',
      'records.json'
    ),
    path.join(
      'dist',
      'data',
      'knowledge',
      'packages',
      'architecture-foundations',
      'relationships.json'
    ),
    path.join(
      'dist',
      'data',
      'knowledge',
      'packages',
      'architecture-foundations',
      'sources.json'
    ),
    ...[
      'knowledge-record',
      'package-manifest',
      'relationship',
      'source',
      'taxonomy',
      'work-queue',
    ].map((name) =>
      path.join('dist', 'data', 'knowledge', 'schemas', `${name}.schema.json`)
    ),
    path.join('dist', 'src', 'index.js'),
    path.join('dist', 'src', 'index.d.ts'),
  ];

  for (const relativePath of requiredFiles) {
    if (!(await exists(path.join(installedRoot, relativePath)))) {
      throw new Error(`Packed package is missing ${relativePath}.`);
    }
  }

  for (const relativePath of [
    'data',
    'src',
    'tests',
    path.join('dist', 'tests'),
  ]) {
    if (await exists(path.join(installedRoot, relativePath))) {
      throw new Error(`Packed package unexpectedly contains ${relativePath}.`);
    }
  }

  const binPath = path.join(
    installDirectory,
    'node_modules',
    '.bin',
    process.platform === 'win32' ? 'orivox.cmd' : 'orivox'
  );
  const smoke = run(binPath, ['--help'], installDirectory);
  if (!smoke.stdout.includes('Available commands')) {
    throw new Error(
      `Packed ORIVOX CLI did not render help output.\n${smoke.stdout}${smoke.stderr}`
    );
  }

  const knowledgeSmokePath = path.join(installDirectory, 'knowledge-smoke.mjs');
  await writeFile(
    knowledgeSmokePath,
    [
      "import { createBrainRegistry } from './node_modules/orivox/dist/src/core/brain/index.js';",
      'const brain = createBrainRegistry();',
      'const summary = brain.knowledge.getSummary();',
      'const coverage = brain.knowledge.getCoverage();',
      'const taxonomy = brain.knowledge.getTaxonomy();',
      'const definedUnits = taxonomy.domains.reduce((sum, d) => sum + d.units.length, 0);',
      "if (summary.permanentRecords < 1) throw new Error('No starter records were installed.');",
      "if (coverage.totalDefinedUnits !== definedUnits) throw new Error('Knowledge coverage unit count mismatch.');",
      "if (!brain.knowledge.getRecordById('architecture.foundation.modularity')) throw new Error('Starter retrieval failed.');",
    ].join('\n') + '\n',
    'utf-8'
  );
  run(process.execPath, [knowledgeSmokePath], installDirectory);

  process.stdout.write(`Package smoke test passed: ${tarballName}\n`);
} finally {
  await rm(temporaryRoot, { recursive: true, force: true });
}
