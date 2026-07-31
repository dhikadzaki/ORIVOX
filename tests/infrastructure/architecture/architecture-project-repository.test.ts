import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { tmpdir } from 'node:os';

import { createFileArchitectureProjectRepository } from '../../../src/infrastructure/architecture/file-architecture-project-repository.js';
import type { ArchitectureProjectRepository } from '../../../src/application/ports/architecture-project-repository.js';

describe('FileArchitectureProjectRepository', () => {
  let tmpDir: string;
  let repo: ArchitectureProjectRepository;

  before(async () => {
    tmpDir = path.join(tmpdir(), `orivox-test-arch-project-${Date.now()}`);
    await fs.mkdir(tmpDir, { recursive: true });
    repo = createFileArchitectureProjectRepository(tmpDir);
  });

  after(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it('creates a project in draft status', async () => {
    const project = await repo.create(
      { projectId: 'arch.project.test', name: 'Test Project', description: 'A test project' },
      '2026-01-01T00:00:00.000Z'
    );
    assert.equal(project.projectId, 'arch.project.test');
    assert.equal(project.name, 'Test Project');
    assert.equal(project.status, 'draft');
    assert.equal(project.version, 1);
  });

  it('checks existence of a project', async () => {
    const exists = await repo.exists('arch.project.test');
    assert.equal(exists, true);
    const notExists = await repo.exists('arch.project.nonexistent');
    assert.equal(notExists, false);
  });

  it('loads a project by ID', async () => {
    const project = await repo.load('arch.project.test');
    assert.notEqual(project, null);
    assert.equal(project!.name, 'Test Project');
  });

  it('returns null for non-existent project', async () => {
    const project = await repo.load('arch.project.nonexistent');
    assert.equal(project, null);
  });

  it('updates a project', async () => {
    const updated = await repo.update(
      'arch.project.test',
      { status: 'active', name: 'Updated Project' },
      '2026-01-01T00:01:00.000Z'
    );
    assert.notEqual(updated, null);
    assert.equal(updated!.status, 'active');
    assert.equal(updated!.name, 'Updated Project');
    assert.equal(updated!.version, 2);
  });

  it('returns null when updating non-existent project', async () => {
    const updated = await repo.update(
      'arch.project.nonexistent',
      { status: 'active' },
      '2026-01-01T00:00:00.000Z'
    );
    assert.equal(updated, null);
  });

  it('lists all projects', async () => {
    const projects = await repo.list();
    assert.ok(projects.length >= 1);
  });

  it('lists projects filtered by status', async () => {
    const active = await repo.list('active');
    assert.ok(active.length >= 1);
    assert.equal(active[0].status, 'active');
    const draft = await repo.list('draft');
    assert.equal(draft.length, 0);
  });

  it('deletes a project', async () => {
    const deleted = await repo.delete('arch.project.test');
    assert.equal(deleted, true);
    const exists = await repo.exists('arch.project.test');
    assert.equal(exists, false);
  });

  it('returns false when deleting non-existent project', async () => {
    const deleted = await repo.delete('arch.project.nonexistent');
    assert.equal(deleted, false);
  });
});
