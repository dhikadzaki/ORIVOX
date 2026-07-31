import { constants } from 'node:fs';
import { access, readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';

import {
  HealthCheckId,
  HealthCheckResult,
  HealthReport,
  HealthStatus,
  SystemPatrol,
  summarizeHealth,
} from '../../application/health/system-patrol.js';
import { WorkspaceRepository } from '../../application/ports/workspace-repository.js';
import {
  calculateKnowledgePackageChecksum,
  BrainRegistry,
  createBrainRegistry,
  createBundledKnowledgePackageSource,
  createKnowledgeLoader,
  KnowledgePackageSource,
  parseSemanticVersion,
  validateKnowledgeManifestCatalog,
  validateKnowledgeTaxonomy,
  validateKnowledgeWorkQueue,
} from '../../core/brain/index.js';
import { ReasoningProvider } from '../../core/reasoning/engine.js';
import { WorkspaceError } from '../../core/knowledge/workspace.js';
import { ProviderConfiguration } from '../config/providerConfig.js';
import { redactText } from '../security/redaction.js';

interface SystemPatrolOptions {
  cwd: string;
  version: string;
  packageRoot: string;
  workspaceRepository: WorkspaceRepository;
  provider: ReasoningProvider;
  providerConfiguration?: ProviderConfiguration;
  commandNames: readonly string[];
  packageSource?: KnowledgePackageSource;
  getBrain?: () => BrainRegistry;
}

interface PackageJson {
  name?: unknown;
  version?: unknown;
  main?: unknown;
  bin?: unknown;
  dependencies?: unknown;
}

const result = (
  id: HealthCheckId,
  label: string,
  status: HealthStatus,
  message: string,
  options: Pick<HealthCheckResult, 'details' | 'action' | 'repaired'> = {}
): HealthCheckResult => ({ id, label, status, message, ...options });

const pathExists = async (filePath: string): Promise<boolean> => {
  try {
    await access(filePath);
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return false;
    throw error;
  }
};

const readJsonObject = async (filePath: string): Promise<Record<string, unknown>> => {
  const value = JSON.parse(await readFile(filePath, 'utf-8')) as unknown;
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`${filePath} must contain a JSON object.`);
  }
  return value as Record<string, unknown>;
};

const listFiles = async (directory: string): Promise<string[]> => {
  const entries = await readdir(directory, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...(await listFiles(entryPath)));
    else if (entry.isFile()) files.push(entryPath);
  }
  return files;
};

const failedMessage = (error: unknown): string =>
  redactText(error instanceof Error ? error.message : String(error));

export const createSystemPatrol = (options: SystemPatrolOptions): SystemPatrol => {
  const packageSource =
    options.packageSource ?? createBundledKnowledgePackageSource();
  const packageLoader = createKnowledgeLoader(packageSource);
  let brain: BrainRegistry | undefined;

  const getBrain = (): BrainRegistry => {
    if (options.getBrain) return options.getBrain();
    brain ??= createBrainRegistry({ packageSource });
    return brain;
  };

  const runCheck = async (
    id: HealthCheckId,
    label: string,
    check: () => Promise<HealthCheckResult> | HealthCheckResult
  ): Promise<HealthCheckResult> => {
    try {
      return await check();
    } catch (error) {
      return result(id, label, 'FAIL', failedMessage(error), {
        action: 'Run `orivox doctor` for details and repair guidance.',
      });
    }
  };

  const checkWorkspace = async (repair: boolean): Promise<HealthCheckResult> => {
    const attemptRecovery = async (
      message: string,
      inspectionError?: unknown
    ): Promise<HealthCheckResult> => {
      if (!options.workspaceRepository.recover) {
        return result(
          'workspace',
          'Workspace',
          'FAIL',
          inspectionError ? failedMessage(inspectionError) : 'Recovery is unavailable.',
          { action: 'Restore or initialize the workspace configuration manually.' }
        );
      }

      try {
        const recovered = await options.workspaceRepository.recover(
          path.basename(options.cwd)
        );
        return result('workspace', 'Workspace', 'PASS', message, {
          repaired: recovered.repaired,
          details: recovered.backupPath
            ? [`Original preserved at ${recovered.backupPath}.`]
            : undefined,
        });
      } catch (recoveryError) {
        return result(
          'workspace',
          'Workspace',
          'FAIL',
          `Workspace repair failed: ${failedMessage(recoveryError)}`,
          {
            details: inspectionError
              ? [`Initial inspection failed: ${failedMessage(inspectionError)}`]
              : undefined,
            action: 'Resolve filesystem access and rerun `orivox doctor --repair`.',
          }
        );
      }
    };

    try {
      const summary = await options.workspaceRepository.summarize();
      if (summary.initialized) {
        return result(
          'workspace',
          'Workspace',
          'PASS',
          `${summary.name ?? 'workspace'} is initialized.`
        );
      }
      if (summary.exists) {
        return result(
          'workspace',
          'Workspace',
          'WARNING',
          'Configuration exists but is not initialized.',
          {
            action:
              'Complete or explicitly remove the existing workspace configuration before initialization.',
          }
        );
      }
      if (repair) {
        return attemptRecovery('Workspace created.');
      }
      return result('workspace', 'Workspace', 'WARNING', 'Not initialized.', {
        action: 'Run `orivox init` or `orivox doctor --repair`.',
      });
    } catch (error) {
      if (
        repair &&
        error instanceof WorkspaceError &&
        error.code === 'INVALID'
      ) {
        return attemptRecovery(
          'Invalid workspace configuration recovered.',
          error
        );
      }
      return result('workspace', 'Workspace', 'FAIL', failedMessage(error), {
        action:
          error instanceof WorkspaceError && error.code === 'IO'
            ? 'Resolve filesystem access before attempting workspace repair.'
            : 'Run `orivox doctor --repair`; the original file will be preserved.',
      });
    }
  };

  const startupChecks = async (repair: boolean): Promise<HealthCheckResult[]> => {
    const checks: Array<Promise<HealthCheckResult>> = [];
    checks.push(checkWorkspace(repair));
    checks.push(
      runCheck('brain', 'Brain', () => {
        const current = getBrain();
        const required = [
          current.knowledge,
          current.memory,
          current.retrieval,
          current.context,
          current.attention,
          current.reasoning,
          current.validation,
          current.decision,
          current.planner,
          current.state,
          current.learning,
        ];
        if (required.some((module) => !module)) {
          throw new Error('One or more Brain modules are unavailable.');
        }
        return result('brain', 'Brain', 'PASS', 'All Brain modules composed.');
      })
    );
    checks.push(
      runCheck('knowledge', 'Knowledge', () => {
        const taxonomy = packageLoader.getTaxonomy();
        const issues = [
          ...validateKnowledgeTaxonomy(taxonomy).issues,
          ...validateKnowledgeManifestCatalog(
            packageLoader.discover(),
            taxonomy
          ).issues,
          ...validateKnowledgeWorkQueue(
            packageLoader.getWorkQueue(),
            taxonomy
          ).issues,
        ];
        if (issues.length > 0) {
          throw new Error(
            issues.map((issue) => `${issue.code}: ${issue.message}`).join('; ')
          );
        }
        const coverage = getBrain().knowledge.getCoverage();
        return result(
          'knowledge',
          'Knowledge',
          'PASS',
          `${coverage.totalCoveredUnits}/${coverage.totalDefinedUnits} taxonomy units covered; corpus expansion remains in progress.`
        );
      })
    );
    checks.push(
      runCheck('packages', 'Packages', () => {
        const knowledgePackage = packageLoader.load('architecture-foundations');
        const checksum = calculateKnowledgePackageChecksum(knowledgePackage);
        if (checksum !== knowledgePackage.manifest.checksum) {
          throw new Error(
            `architecture-foundations checksum mismatch: expected ${knowledgePackage.manifest.checksum}, calculated ${checksum}.`
          );
        }
        const ready = packageLoader
          .discover()
          .filter((manifest) => manifest.status === 'ready');
        if (
          ready.length !== 1 ||
          ready[0].id !== 'architecture-foundations'
        ) {
          throw new Error('Ready package discovery is inconsistent.');
        }
        return result(
          'packages',
          'Packages',
          'PASS',
          `architecture-foundations@${knowledgePackage.manifest.version} verified.`
        );
      })
    );
    checks.push(
      runCheck('repository', 'Repository', () => {
        const { records, relationships, sources } =
          getBrain().diagnostics.getKnowledgeIntegrity();
        const recordIds = new Set(records.map((record) => record.id));
        const sourceIds = new Set(sources.map((source) => source.id));
        for (const record of records) {
          for (const reference of record.sources) {
            if (!sourceIds.has(reference.sourceId)) {
              throw new Error(
                `Record '${record.id}' has missing source '${reference.sourceId}'.`
              );
            }
          }
        }
        for (const relationship of relationships) {
          if (
            !recordIds.has(relationship.sourceId) ||
            !recordIds.has(relationship.targetId)
          ) {
            throw new Error(
              `Relationship '${relationship.id}' has a missing endpoint.`
            );
          }
          for (const sourceId of relationship.evidenceReferences) {
            if (!sourceIds.has(sourceId)) {
              throw new Error(
                `Relationship '${relationship.id}' references missing source '${sourceId}'.`
              );
            }
          }
        }
        return result(
          'repository',
          'Repository',
          'PASS',
          `${records.length} records, ${relationships.length} relationships, and ${sources.length} sources are consistent.`
        );
      })
    );
    checks.push(
      runCheck('registry', 'Registry', () => {
        const diagnostics = getBrain().diagnostics;
        const verify = (): boolean => {
          const current = diagnostics.getKnowledgeIntegrity();
          const recordIds = current.records
            .map((record) => record.id)
            .sort();
          const relationshipIds = current.relationships
            .map((relationship) => relationship.id)
            .sort();
          return (
            JSON.stringify(recordIds) ===
              JSON.stringify(current.indexedRecordIds) &&
            JSON.stringify(relationshipIds) ===
              JSON.stringify(current.indexedRelationshipIds)
          );
        };
        if (!verify() && repair) {
          diagnostics.rebuildKnowledgeIndexes();
          if (verify()) {
            return result(
              'registry',
              'Registry',
              'PASS',
              'Registry indexes rebuilt.',
              { repaired: true }
            );
          }
        }
        if (!verify()) throw new Error('Registry indexes do not match repository data.');
        return result(
          'registry',
          'Registry',
          'PASS',
          'Record and relationship indexes match repository data.'
        );
      })
    );
    checks.push(
      runCheck('provider', 'Provider', async () => {
        if (
          typeof options.provider.name !== 'string' ||
          typeof options.provider.isAvailable !== 'function' ||
          typeof options.provider.analyze !== 'function'
        ) {
          throw new Error('Provider does not implement the required contract.');
        }
        const configuration = options.providerConfiguration;
        const available = configuration?.configured ?? options.provider.isAvailable();
        const details = configuration
          ? [
              `Selected: ${configuration.name} (${configuration.source}).`,
              `Model: ${configuration.model ?? 'not configured'}.`,
              ...(configuration.endpoint
                ? [`Endpoint: ${configuration.endpoint}.`]
                : []),
              `Credentials: ${configuration.credentialRequired
                ? configuration.credentialPresent
                  ? 'present'
                  : 'missing'
                : 'not required'}.`,
              'Connectivity: not tested.',
              ...configuration.issues,
            ]
          : undefined;
        if (!available) {
          return result(
            'provider',
            'Provider',
            'WARNING',
            `${configuration?.name ?? options.provider.name} is not configured; deterministic features remain available.`,
            {
              details,
              action:
                'Configure a reasoning provider when provider-backed analysis is required.',
            }
          );
        }
        return result(
          'provider',
          'Provider',
          'PASS',
          `${configuration?.name ?? options.provider.name} is configured; connectivity was not tested.`,
          { details }
        );
      })
    );
    checks.push(
      runCheck('storage', 'Storage', async () => {
        await access(options.cwd, constants.R_OK | constants.W_OK);
        return result(
          'storage',
          'Storage',
          'PASS',
          'Working directory is readable and writable.'
        );
      })
    );
    checks.push(
      runCheck('configuration', 'Configuration', async () => {
        const metadata = (await readJsonObject(
          path.join(options.packageRoot, 'package.json')
        )) as PackageJson;
        if (
          metadata.name !== 'orivox' ||
          typeof metadata.version !== 'string' ||
          !parseSemanticVersion(metadata.version)
        ) {
          throw new Error('package.json identity or version is invalid.');
        }
        return result(
          'configuration',
          'Configuration',
          'PASS',
          'Package metadata contract is valid.'
        );
      })
    );
    checks.push(
      runCheck('filesystem', 'Filesystem', async () => {
        const required = [
          'package.json',
          'README.md',
          'LICENSE',
          path.join('dist', 'src', 'index.js'),
          path.join(
            'dist',
            'data',
            'knowledge',
            'packages',
            'architecture-foundations',
            'manifest.json'
          ),
          path.join('dist', 'data', 'knowledge', 'catalog', 'taxonomy.json'),
        ];
        const missing: string[] = [];
        for (const relativePath of required) {
          if (!(await pathExists(path.join(options.packageRoot, relativePath)))) {
            missing.push(relativePath);
          }
        }
        if (missing.length > 0) {
          throw new Error(`Required files are missing: ${missing.join(', ')}.`);
        }
        return result(
          'filesystem',
          'Filesystem',
          'PASS',
          `${required.length} required runtime files found.`
        );
      })
    );

    return Promise.all(checks);
  };

  const doctorChecks = async (): Promise<HealthCheckResult[]> => {
    const checks: HealthCheckResult[] = [];
    checks.push(
      await runCheck('permissions', 'Filesystem permissions', async () => {
        const checkPaths = [
          options.cwd,
          path.join(options.packageRoot, 'dist'),
          path.join(options.packageRoot, 'dist', 'data'),
        ];
        const errors: string[] = [];
        for (const checkPath of checkPaths) {
          if (!(await pathExists(checkPath))) continue;
          try {
            await access(checkPath, constants.R_OK);
          } catch {
            errors.push(`${checkPath} is not readable`);
          }
        }
        if (errors.length > 0) {
          return result(
            'permissions',
            'Filesystem permissions',
            'FAIL',
            `${errors.length} path${errors.length === 1 ? '' : 's'} have permission issues.`,
            {
              details: errors,
              action: 'Verify that the ORIVOX directories have read permissions.',
            }
          );
        }
        return result(
          'permissions',
          'Filesystem permissions',
          'PASS',
          'All required paths have read access.'
        );
      })
    );
    checks.push(
      await runCheck('versions', 'Version consistency', async () => {
        const packageJson = await readJsonObject(
          path.join(options.packageRoot, 'package.json')
        );
        const packageVersion = packageJson.version;
        if (packageVersion !== options.version) {
          throw new Error(
            `Runtime version '${options.version}' differs from package '${String(packageVersion)}'.`
          );
        }
        const lockPath = path.join(options.packageRoot, 'package-lock.json');
        if (await pathExists(lockPath)) {
          const lock = await readJsonObject(lockPath);
          const lockPackages = lock.packages;
          const lockRoot =
            typeof lockPackages === 'object' &&
            lockPackages !== null &&
            !Array.isArray(lockPackages)
              ? (lockPackages as Record<string, unknown>)['']
              : undefined;
          const lockRootVersion =
            typeof lockRoot === 'object' &&
            lockRoot !== null &&
            !Array.isArray(lockRoot)
              ? (lockRoot as Record<string, unknown>).version
              : undefined;
          if (
            lock.version !== packageVersion ||
            lockRootVersion !== packageVersion
          ) {
            throw new Error('package-lock.json version differs from package.json.');
          }
        }
        return result(
          'versions',
          'Version consistency',
          'PASS',
          `Package and lockfile metadata use version ${options.version}.`
        );
      })
    );
    checks.push(
      await runCheck('dependencies', 'Dependencies', async () => {
        const packageJson = await readJsonObject(
          path.join(options.packageRoot, 'package.json')
        );
        const dependencies =
          typeof packageJson.dependencies === 'object' &&
          packageJson.dependencies !== null &&
          !Array.isArray(packageJson.dependencies)
            ? Object.keys(packageJson.dependencies)
            : [];
        const require = createRequire(path.join(options.packageRoot, 'package.json'));
        for (const dependency of dependencies) require.resolve(dependency);
        return result(
          'dependencies',
          'Dependencies',
          'PASS',
          `${dependencies.length} declared runtime dependencies resolved.`
        );
      })
    );
    checks.push(
      await runCheck('project-structure', 'Project structure', async () => {
        const sourceCheckout = await pathExists(
          path.join(options.packageRoot, 'src')
        );
        const required = sourceCheckout
          ? [
              'src/index.ts',
              'tests',
              'data/knowledge',
              'scripts',
              'tsconfig.json',
              'package-lock.json',
            ]
          : ['dist/src', 'dist/data/knowledge', 'docs'];
        const missing: string[] = [];
        for (const relativePath of required) {
          if (!(await pathExists(path.join(options.packageRoot, relativePath)))) {
            missing.push(relativePath);
          }
        }
        if (missing.length > 0) {
          throw new Error(`Project structure is missing: ${missing.join(', ')}.`);
        }
        return result(
          'project-structure',
          'Project structure',
          'PASS',
          sourceCheckout
            ? 'Source checkout structure is complete.'
            : 'Installed distribution structure is complete.'
        );
      })
    );
    checks.push(
      await runCheck('build', 'Build', async () => {
        const emittedRoot = path.join(options.packageRoot, 'dist');
        const emittedEntry = path.join(emittedRoot, 'src', 'index.js');
        await access(emittedEntry, constants.R_OK);
        if (await pathExists(path.join(options.packageRoot, 'src'))) {
          const mappings: Array<{
            sourceRoot: string;
            emittedRoot: string;
            emittedPaths: (relativePath: string) => string[];
          }> = [
            {
              sourceRoot: path.join(options.packageRoot, 'src'),
              emittedRoot: path.join(emittedRoot, 'src'),
              emittedPaths: (relativePath: string): string[] =>
                relativePath.endsWith('.ts') && !relativePath.endsWith('.d.ts')
                  ? [
                      relativePath.slice(0, -3) + '.js',
                      relativePath.slice(0, -3) + '.d.ts',
                    ]
                  : [],
            },
            {
              sourceRoot: path.join(options.packageRoot, 'data'),
              emittedRoot: path.join(emittedRoot, 'data'),
              emittedPaths: (relativePath: string): string[] => [relativePath],
            },
          ];
          const drift: string[] = [];
          for (const mapping of mappings) {
            if (!(await pathExists(mapping.sourceRoot))) continue;
            const expected = new Set<string>();
            for (const sourcePath of await listFiles(mapping.sourceRoot)) {
              const relativeSource = path.relative(mapping.sourceRoot, sourcePath);
              for (const relativeEmitted of mapping.emittedPaths(relativeSource)) {
                expected.add(relativeEmitted);
                const emittedPath = path.join(mapping.emittedRoot, relativeEmitted);
                if (!(await pathExists(emittedPath))) {
                  drift.push(
                    `${relativeSource} has no emitted ${relativeEmitted}`
                  );
                  continue;
                }
                if (
                  (await stat(sourcePath)).mtimeMs >
                  (await stat(emittedPath)).mtimeMs
                ) {
                  drift.push(
                    `${relativeSource} is newer than ${relativeEmitted}`
                  );
                }
              }
            }
            if (!(await pathExists(mapping.emittedRoot))) continue;
            for (const emittedPath of await listFiles(mapping.emittedRoot)) {
              const relativeEmitted = path.relative(
                mapping.emittedRoot,
                emittedPath
              );
              const relevant =
                mapping.sourceRoot.endsWith(`${path.sep}src`)
                  ? relativeEmitted.endsWith('.js') ||
                    relativeEmitted.endsWith('.d.ts')
                  : true;
              if (relevant && !expected.has(relativeEmitted)) {
                drift.push(`${relativeEmitted} has no source file`);
              }
            }
          }
          if (drift.length > 0) {
            return result(
              'build',
              'Build',
              'WARNING',
              `Build output has ${drift.length} stale or missing artifact${drift.length === 1 ? '' : 's'}.`,
              {
                details: drift.slice(0, 20),
                action: 'Run `npm run build`.',
              }
            );
          }
        }
        return result(
          'build',
          'Build',
          'PASS',
          'Emitted runtime exists and is current.',
          { details: ['Compilation is enforced separately by `npm run verify`.'] }
        );
      })
    );
    checks.push(
      await runCheck('imports', 'Imports', async () => {
        const emittedRoot = path.join(options.packageRoot, 'dist', 'src');
        const javascriptFiles = (await listFiles(emittedRoot)).filter((filePath) =>
          filePath.endsWith('.js')
        );
        const missing: string[] = [];
        const importPattern =
          /(?:from\s+|import\s*(?:\(\s*)?)['"](\.[^'"]+)['"]/g;
        for (const filePath of javascriptFiles) {
          const source = await readFile(filePath, 'utf-8');
          for (const match of source.matchAll(importPattern)) {
            const target = path.resolve(path.dirname(filePath), match[1]);
            if (!(await pathExists(target)) || !(await stat(target)).isFile()) {
              missing.push(`${path.relative(options.packageRoot, filePath)} -> ${match[1]}`);
            }
          }
        }
        if (missing.length > 0) {
          throw new Error(`Broken relative imports: ${missing.join(', ')}.`);
        }
        return result(
          'imports',
          'Imports',
          'PASS',
          `${javascriptFiles.length} emitted modules have resolvable relative imports.`
        );
      })
    );
    checks.push(
      await runCheck('cli', 'CLI', () => {
        const required = [
          'help',
          'status',
          'doctor',
          'identity',
          'init',
          'scope',
          'requirements',
          'knowledge',
          'architect',
        ];
        const missing = required.filter(
          (command) => !options.commandNames.includes(command)
        );
        if (missing.length > 0) {
          throw new Error(`Commands unavailable: ${missing.join(', ')}.`);
        }
        if (new Set(options.commandNames).size !== options.commandNames.length) {
          throw new Error('Command registry contains duplicates.');
        }
        return result(
          'cli',
          'CLI',
          'PASS',
          `${options.commandNames.length} commands are registered.`
        );
      })
    );
    return checks;
  };

  return {
    inspect: async (request = {}): Promise<HealthReport> => {
      const mode = request.mode ?? 'startup';
      const repair = mode === 'doctor' && request.repair === true;
      const checks = await startupChecks(repair);
      if (mode === 'doctor') checks.push(...(await doctorChecks()));
      return {
        generatedAt: new Date().toISOString(),
        mode,
        status: summarizeHealth(checks),
        checks,
      };
    },
  };
};
