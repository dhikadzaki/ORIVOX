#!/usr/bin/env node
import path from 'node:path';
import process from 'node:process';
import { realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

import { createCommandContext } from './application/commandContext.js';
import { COMMAND_NAMES, run } from './cli/commands/index.js';
import { printHealthReport } from './cli/health-report.js';
import { printError } from './cli/output.js';
import {
  loadPackageMetadata,
  locatePackageRoot,
} from './infrastructure/config/packageMetadata.js';
import { createSystemPatrol } from './infrastructure/health/system-patrol.js';
import { createNoopProvider } from './infrastructure/providers/noopProvider.js';
import { createFileWorkspaceRepository } from './infrastructure/storage/workspaceRepository.js';
import {
  BrainRegistry,
  createBrainRegistry,
  createBundledKnowledgePackageSource,
} from './core/brain/index.js';

export const main = async (
  argv: string[] = process.argv.slice(2)
): Promise<number> => {
  const cwd = process.cwd();
  const [packageMetadata, packageRoot] = await Promise.all([
    loadPackageMetadata(),
    locatePackageRoot(),
  ]);
  const workspaceRepository = createFileWorkspaceRepository(cwd);
  const provider = createNoopProvider();
  const packageSource = createBundledKnowledgePackageSource();
  let brain: BrainRegistry | undefined;
  const getBrain = (): BrainRegistry => {
    brain ??= createBrainRegistry({ packageSource });
    return brain;
  };
  const patrol = createSystemPatrol({
    version: packageMetadata.version,
    packageRoot,
    cwd,
    workspaceRepository,
    provider,
    commandNames: COMMAND_NAMES,
    packageSource,
    getBrain,
  });
  const context = createCommandContext({
    version: packageMetadata.version,
    cwd,
    workspaceRepository,
    provider,
    patrol,
    getBrain,
  });

  let healthExitCode = 0;
  if (argv[0] !== 'doctor') {
    const report = await patrol.inspect({ mode: 'startup' });
    printHealthReport(report, 'Startup Health');
    if (report.status === 'FAIL') healthExitCode = 1;
  }

  const commandExitCode = await run(argv, context);
  return Math.max(healthExitCode, commandExitCode);
};

const isDirectExecution = (): boolean => {
  if (!process.argv[1]) return false;
  const resolved = path.resolve(process.argv[1]);
  try {
    return pathToFileURL(realpathSync(resolved)).href === import.meta.url;
  } catch {
    return pathToFileURL(resolved).href === import.meta.url;
  }
};

if (isDirectExecution()) {
  main()
    .then((exitCode) => {
      process.exitCode = exitCode;
    })
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      printError(`Error: ${message}`);
      if (process.env.ORIVOX_DEBUG && error instanceof Error && error.stack) {
        printError(error.stack);
      }
      process.exitCode = 1;
    });
}
