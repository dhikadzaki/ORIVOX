#!/usr/bin/env node
import path from 'node:path';
import process from 'node:process';
import { realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

import { createCommandContext } from './application/commandContext.js';
import { COMMAND_NAMES, run } from './cli/commands/index.js';
import { printHealthReport } from './cli/health-report.js';
import { printError } from './cli/output.js';
import { parseGlobalOptions } from './cli/global-options.js';
import {
  loadPackageMetadata,
  locatePackageRoot,
} from './infrastructure/config/packageMetadata.js';
import { createSystemPatrol } from './infrastructure/health/system-patrol.js';
import { resolveProviderConfiguration } from './infrastructure/config/providerConfig.js';
import { createProviderRegistry } from './infrastructure/providers/providerRegistry.js';
import { createFileWorkspaceRepository } from './infrastructure/storage/workspaceRepository.js';
import { redactText } from './infrastructure/security/redaction.js';
import { createFileRequirementsAnalysisRepository } from './infrastructure/storage/requirementsAnalysisRepository.js';
import { createFileRequirementsSessionRepository } from './infrastructure/storage/requirementsSessionRepository.js';
import { startOrivoxRepl } from './cli/orivox-repl.js';
import { createProductionAiEngine, createAiEngineReasoningProvider } from './application/reasoning/createProductionAiEngine.js';
import { createArchitectureIntelligenceFacade } from './application/architecture/architecture-intelligence-facade.js';
import {
  BrainRegistry,
  createBrainRegistry,
  createBundledKnowledgePackageSource,
} from './core/brain/index.js';

const usesMachineRequirementsOutput = (argv: readonly string[]): boolean => {
  if (argv[0] !== 'requirements') return false;
  if (argv[1] === 'export') return true;
  const formatIndex = argv.findIndex(
    (argument) => argument === '--format' || argument.startsWith('--format=')
  );
  if (formatIndex < 0) return false;
  const argument = argv[formatIndex];
  const format = argument?.startsWith('--format=')
    ? argument.slice('--format='.length)
    : argv[formatIndex + 1];
  return format === 'json' || format === 'markdown';
};

export const main = async (
  argv: string[] = process.argv.slice(2)
): Promise<number> => {
  const globalOptions = parseGlobalOptions(argv);
  if (globalOptions.error) {
    printError(globalOptions.error);
    printError('Usage: orivox [--provider <name>] <command>');
    return 2;
  }
  const commandArgv = globalOptions.argv;
  const cwd = process.cwd();
  const [packageMetadata, packageRoot] = await Promise.all([
    loadPackageMetadata(),
    locatePackageRoot(),
  ]);
  const workspaceRepository = createFileWorkspaceRepository(cwd);
  const requirementsAnalysisRepository =
    createFileRequirementsAnalysisRepository(cwd);
  const requirementsSessionRepository =
    createFileRequirementsSessionRepository(cwd);
  let workspace = null;
  try {
    workspace = await workspaceRepository.load();
  } catch {
    // System patrol reports invalid workspace configuration without blocking startup.
  }
  const providerRegistry = createProviderRegistry();
  const providerDescriptors = providerRegistry.list();
  const providerConfiguration = resolveProviderConfiguration({
    workspace,
    env: process.env,
    providerOverride: globalOptions.providerOverride,
    supportedProviders: providerDescriptors.map((provider) => provider.name),
    credentialEnvironments: Object.fromEntries(
      providerDescriptors.map((provider) => [provider.name, provider.credentialEnv])
    ),
  });
  const packageSource = createBundledKnowledgePackageSource();
  let brain: BrainRegistry | undefined;
  const getBrain = (): BrainRegistry => {
    brain ??= createBrainRegistry({ packageSource });
    return brain;
  };
  const aiEngine = createProductionAiEngine();
  const aiProvider = createAiEngineReasoningProvider();
  const patrol = createSystemPatrol({
    version: packageMetadata.version,
    packageRoot,
    cwd,
    workspaceRepository,
    provider: aiProvider,
    providerConfiguration,
    commandNames: COMMAND_NAMES,
    packageSource,
    getBrain,
  });
  const architectureIntelligence = createArchitectureIntelligenceFacade(cwd);
  const context = createCommandContext({
    version: packageMetadata.version,
    cwd,
    workspaceRepository,
    provider: aiProvider,
    aiEngine,
    architectureIntelligence,
    providerConfiguration,
    providerRegistry,
    patrol,
    getBrain,
    requirementsAnalysisRepository,
    requirementsSessionRepository,
  });

  if (
    commandArgv.length === 0 &&
    process.stdin.isTTY === true &&
    process.stdout.isTTY === true
  ) {
    return startOrivoxRepl(context);
  }

  let healthExitCode = 0;
  if (commandArgv[0] !== 'doctor') {
    const report = await patrol.inspect({ mode: 'startup' });
    if (!usesMachineRequirementsOutput(commandArgv)) {
      printHealthReport(report, 'Startup Health');
    }
    if (report.status === 'FAIL') healthExitCode = 1;
  }

  const commandExitCode = await run(commandArgv, context);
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
      const message = redactText(error instanceof Error ? error.message : String(error));
      printError(`Error: ${message}`);
      if (process.env.ORIVOX_DEBUG && error instanceof Error && error.stack) {
        printError(redactText(error.stack));
      }
      process.exitCode = 1;
    });
}
