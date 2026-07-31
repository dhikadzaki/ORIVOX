import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { tmpdir } from 'node:os';

import { createFileArchitectureProjectRepository } from '../../../src/infrastructure/architecture/file-architecture-project-repository.js';
import { createArchitectureProjectService } from '../../../src/application/architecture/architecture-project-service.js';
import type { ArchitectureProjectService } from '../../../src/application/architecture/architecture-project-service.js';
import { deterministicArchitectureProjectId } from '../../../src/core/architecture-intelligence/models.js';

describe('ArchitectureProjectService', () => {
  let tmpDir: string;
  let service: ArchitectureProjectService;

  before(async () => {
    tmpDir = path.join(tmpdir(), `orivox-test-arch-service-${Date.now()}`);
    await fs.mkdir(tmpDir, { recursive: true });
    const repo = createFileArchitectureProjectRepository(tmpDir);
    service = createArchitectureProjectService(repo);
  });

  after(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it('creates a project successfully', async () => {
    const result = await service.createProject({
      name: 'E-Commerce Platform',
      description: 'Next generation e-commerce platform architecture',
    });
    assert.equal(result.ok, true);
    assert.notEqual(result.value, undefined);
    assert.equal(result.value!.name, 'E-Commerce Platform');
    assert.equal(result.value!.status, 'draft');
  });

  it('returns error when creating duplicate project', async () => {
    const result = await service.createProject({
      name: 'E-Commerce Platform',
      description: 'Duplicate',
    });
    assert.equal(result.ok, false);
    assert.ok(result.errors.length > 0);
    assert.equal(result.errors[0].code, 'ARCHITECTURE_PROJECT_NOT_FOUND');
  });

  it('returns error when name is empty', async () => {
    const result = await service.createProject({
      name: '',
      description: 'Empty name',
    });
    assert.equal(result.ok, false);
    assert.equal(result.errors[0].code, 'REQUIREMENT_INVALID');
  });

  it('gets a project by ID', async () => {
    const projectId = deterministicArchitectureProjectId('E-Commerce Platform');
    const result = await service.getProject(projectId);
    assert.equal(result.ok, true);
    assert.equal(result.value!.projectId, projectId);
  });

  it('returns error for non-existent project', async () => {
    const result = await service.getProject('arch.project.nonexistent');
    assert.equal(result.ok, false);
    assert.equal(result.errors[0].code, 'ARCHITECTURE_PROJECT_NOT_FOUND');
  });

  it('lists all projects', async () => {
    const result = await service.listProjects();
    assert.equal(result.ok, true);
    assert.ok(result.values.length >= 1);
  });

  it('lists projects filtered by status', async () => {
    const result = await service.listProjects('draft');
    assert.equal(result.ok, true);
    assert.ok(result.values.length >= 1);
  });

  it('updates project status', async () => {
    const projectId = deterministicArchitectureProjectId('E-Commerce Platform');
    const result = await service.updateProjectStatus(projectId, 'active');
    assert.equal(result.ok, true);
    assert.equal(result.value!.status, 'active');
  });

  it('completes a project', async () => {
    const projectId = deterministicArchitectureProjectId('E-Commerce Platform');
    const result = await service.completeProject(projectId);
    assert.equal(result.ok, true);
    assert.equal(result.value!.status, 'completed');
    assert.notEqual(result.value!.completedAt, undefined);
  });

  it('deletes a project', async () => {
    const projectId = deterministicArchitectureProjectId('E-Commerce Platform');
    const result = await service.deleteProject(projectId);
    assert.equal(result.ok, true);
    assert.equal(result.value, true);
  });
});
