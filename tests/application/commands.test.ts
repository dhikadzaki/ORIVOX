import { describe, it } from 'node:test';
import assert from 'node:assert';

import { statusCommand } from '../../src/application/commands/statusCommand.js';
import { initCommand } from '../../src/application/commands/initCommand.js';
import { helpCommand } from '../../src/application/commands/helpCommand.js';
import { createCommandContext } from '../../src/application/commandContext.js';
import { createNoopProvider } from '../../src/infrastructure/providers/noopProvider.js';
import {
  Workspace,
  WorkspaceError,
  WorkspaceSummary,
} from '../../src/core/knowledge/workspace.js';
import { WorkspaceRepository } from '../../src/infrastructure/storage/workspaceRepository.js';

const createMemoryRepository = (seed: Workspace | null = null): WorkspaceRepository => {
  let workspace = seed;

  const exists = async (): Promise<boolean> => workspace !== null;
  const load = async (): Promise<Workspace | null> => workspace;
  const save = async (updated: Workspace): Promise<void> => {
    workspace = updated;
  };
  const initialize = async (name: string): Promise<Workspace> => {
    if (workspace?.initialized) {
      throw new WorkspaceError('already initialized', 'ALREADY_INITIALIZED');
    }
    const now = new Date().toISOString();
    workspace = {
      name,
      version: '0.1.0',
      path: '/test',
      initialized: true,
      createdAt: now,
      updatedAt: now,
    };
    return workspace;
  };
  const summarize = async (): Promise<WorkspaceSummary> => ({
    initialized: workspace?.initialized ?? false,
    path: '/test',
    name: workspace?.name ?? null,
    exists: workspace !== null,
  });

  return { exists, load, save, initialize, summarize };
};

const createTestContext = (repo: WorkspaceRepository) =>
  createCommandContext({
    version: '0.1.0',
    cwd: '/test',
    workspaceRepository: repo,
    provider: createNoopProvider(),
  });

describe('command use cases', () => {
  it('status reports not ready when no workspace exists', async () => {
    const result = await statusCommand(createTestContext(createMemoryRepository()));

    assert.strictEqual(result.version, '0.1.0');
    assert.strictEqual(result.ready, false);
    assert.strictEqual(result.workspace.initialized, false);
    assert.strictEqual(result.providerReady, false);
  });

  it('init creates and initializes a workspace', async () => {
    const repo = createMemoryRepository();
    const result = await initCommand(createTestContext(repo), 'my-project');

    assert.strictEqual(result.workspace.name, 'my-project');
    assert.strictEqual(result.workspace.initialized, true);
    assert.strictEqual(result.created, true);

    const status = await statusCommand(createTestContext(repo));
    assert.strictEqual(status.ready, true);
  });

  it('help lists the initial commands', async () => {
    const result = await helpCommand();

    const names = result.commands.map((c) => c.name);
    assert(names.includes('orivox'));
    assert(names.includes('orivox help'));
    assert(names.includes('orivox version'));
    assert(names.includes('orivox status'));
    assert(names.includes('orivox identity'));
    assert(names.includes('orivox init'));
  });
});
