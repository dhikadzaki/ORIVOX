import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { tmpdir } from 'node:os';

import { createFileArchitectureArtifactRepository } from '../../../src/infrastructure/architecture/file-architecture-artifact-repository.js';
import { createEvidenceReference, createProvenanceRecord } from '../../../src/core/architecture-intelligence/models.js';
import type { ArchitectureArtifactRepository } from '../../../src/application/ports/architecture-artifact-repository.js';

describe('FileArchitectureArtifactRepository', () => {
  let tmpDir: string;
  let repo: ArchitectureArtifactRepository;

  before(async () => {
    tmpDir = path.join(tmpdir(), `orivox-test-arch-artifact-${Date.now()}`);
    await fs.mkdir(tmpDir, { recursive: true });
    repo = createFileArchitectureArtifactRepository(tmpDir);
  });

  after(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it('creates an artifact in draft status', async () => {
    const evidence = createEvidenceReference('evt-001', 'USER_PROVIDED');
    const provenance = createProvenanceRecord('USER_PROVIDED', 'FACT', { evidence: [evidence] });

    const artifact = await repo.create({
      artifactId: 'arch.artifact.test.blueprint.v0001',
      projectId: 'arch.project.test',
      type: 'blueprint',
      name: 'Test Blueprint',
      description: 'A test blueprint',
      provenance,
      payload: Object.freeze({}),
    }, '2026-01-01T00:00:00.000Z');

    assert.equal(artifact.artifactId, 'arch.artifact.test.blueprint.v0001');
    assert.equal(artifact.projectId, 'arch.project.test');
    assert.equal(artifact.type, 'blueprint');
    assert.equal(artifact.status, 'draft');
    assert.equal(artifact.version, 1);
    assert.equal(artifact.provenance.factLabel, 'FACT');
  });

  it('loads an artifact by ID', async () => {
    const artifact = await repo.load('arch.artifact.test.blueprint.v0001');
    assert.notEqual(artifact, null);
    assert.equal(artifact!.name, 'Test Blueprint');
  });

  it('returns null for non-existent artifact', async () => {
    const artifact = await repo.load('arch.artifact.nonexistent');
    assert.equal(artifact, null);
  });

  it('updates an artifact', async () => {
    const updated = await repo.update(
      'arch.artifact.test.blueprint.v0001',
      { status: 'approved', name: 'Approved Blueprint' },
      '2026-01-01T00:01:00.000Z'
    );
    assert.notEqual(updated, null);
    assert.equal(updated!.status, 'approved');
    assert.equal(updated!.name, 'Approved Blueprint');
    assert.equal(updated!.version, 2);
  });

  it('lists artifacts by project', async () => {
    const artifacts = await repo.listByProject('arch.project.test');
    assert.ok(artifacts.length >= 1);
  });

  it('lists artifacts by type', async () => {
    const artifacts = await repo.listByType('blueprint', 'arch.project.test');
    assert.ok(artifacts.length >= 1);
  });

  it('deletes an artifact', async () => {
    const deleted = await repo.delete('arch.artifact.test.blueprint.v0001');
    assert.equal(deleted, true);
    const exists = await repo.exists('arch.artifact.test.blueprint.v0001');
    assert.equal(exists, false);
  });
});
