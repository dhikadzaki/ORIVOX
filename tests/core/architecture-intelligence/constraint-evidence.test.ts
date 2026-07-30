import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { tmpdir } from 'node:os';

import { createFileConstraintEvidenceRepository } from '../../../src/infrastructure/architecture/file-constraint-evidence-repository.js';
import { createConstraintEvidenceService } from '../../../src/core/architecture-intelligence/constraint-evidence/service.js';
import { findUnsupportedClaims, findStaleAssumptions, findConflictingEvidence } from '../../../src/core/architecture-intelligence/constraint-evidence/validation.js';
import { CONSTRAINT_EVIDENCE_SCHEMA_VERSION, deterministicAssumptionId, deterministicEvidenceId } from '../../../src/core/architecture-intelligence/constraint-evidence/types.js';
import type { Assumption, Evidence } from '../../../src/core/architecture-intelligence/constraint-evidence/types.js';

const PROJECT_ID = 'arch.project.test-ce';

describe('Constraint & Evidence Engine', () => {
  let tmpDir: string;
  let service: ReturnType<typeof createConstraintEvidenceService>;

  before(async () => {
    tmpDir = path.join(tmpdir(), `orivox-test-ce-${Date.now()}`);
    await fs.mkdir(tmpDir, { recursive: true });
    const repo = createFileConstraintEvidenceRepository(tmpDir);
    service = createConstraintEvidenceService(repo);
  });

  after(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it('creates a constraint', async () => {
    const c = await service.createConstraint({
      projectId: PROJECT_ID,
      type: 'BUDGET',
      description: 'Total budget cannot exceed $500k',
      source: 'Stakeholder interview',
      impact: 'Limits infrastructure choices',
    });
    assert.equal(c.projectId, PROJECT_ID);
    assert.equal(c.type, 'BUDGET');
    assert.equal(c.verificationStatus, 'unverified');
  });

  it('creates an assumption', async () => {
    const a = await service.createAssumption({
      projectId: PROJECT_ID,
      description: 'Users will access the system via web browsers',
      hypothesis: 'Mobile app is not needed in first release',
      expirationType: 'milestone_bound',
    });
    assert.equal(a.projectId, PROJECT_ID);
    assert.equal(a.expirationType, 'milestone_bound');
    assert.equal(a.verificationStatus, 'unverified');
  });

  it('creates evidence', async () => {
    const e = await service.createEvidence({
      projectId: PROJECT_ID,
      description: '95% of support tickets are from web users',
      sourceType: 'support_analytics',
      strength: 'strong',
    });
    assert.equal(e.projectId, PROJECT_ID);
    assert.equal(e.strength, 'strong');
  });

  it('lists all entities by project', async () => {
    const result = await service.listByProject(PROJECT_ID);
    assert.equal(result.constraints.length, 1);
    assert.equal(result.assumptions.length, 1);
    assert.equal(result.evidence.length, 1);
  });

  describe('Validation', () => {
    it('finds unsupported claims', () => {
      const assumptions: Assumption[] = [
        Object.freeze({
          schemaVersion: CONSTRAINT_EVIDENCE_SCHEMA_VERSION,
          assumptionId: deterministicAssumptionId(PROJECT_ID, 1),
          projectId: PROJECT_ID,
          description: 'Users prefer CLI over GUI',
          hypothesis: 'CLI adoption will be high',
          expirationType: 'permanent',
          verificationStatus: 'unverified',
          evidenceIds: ['nonexistent'],
          decisionIds: [],
          tags: [],
          version: 1,
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
          metadata: Object.freeze({}),
        }),
      ];
      const evidence: Evidence[] = [];
      const result = findUnsupportedClaims(assumptions, evidence);
      assert.equal(result.length, 1);
    });

    it('finds stale assumptions', () => {
      const assumptions: Assumption[] = [
        Object.freeze({
          schemaVersion: CONSTRAINT_EVIDENCE_SCHEMA_VERSION,
          assumptionId: deterministicAssumptionId(PROJECT_ID, 2),
          projectId: PROJECT_ID,
          description: 'Old assumption',
          hypothesis: 'Test',
          expirationType: 'temporary',
          expiresAt: '2025-01-01T00:00:00.000Z',
          verificationStatus: 'unverified',
          evidenceIds: [],
          decisionIds: [],
          tags: [],
          version: 1,
          createdAt: '2025-01-01T00:00:00.000Z',
          updatedAt: '2025-01-01T00:00:00.000Z',
          metadata: Object.freeze({}),
        }),
      ];
      const result = findStaleAssumptions(assumptions, '2026-06-01T00:00:00.000Z');
      assert.equal(result.length, 1);
    });

    it('finds conflicting evidence', () => {
      const evidence: Evidence[] = [
        Object.freeze({
          schemaVersion: CONSTRAINT_EVIDENCE_SCHEMA_VERSION,
          evidenceId: deterministicEvidenceId(PROJECT_ID, 1),
          projectId: PROJECT_ID,
          description: 'System must use PostgreSQL',
          sourceType: 'architect_decision',
          strength: 'strong',
          verificationStatus: 'verified',
          tags: [],
          version: 1,
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
          metadata: Object.freeze({}),
        }),
        Object.freeze({
          schemaVersion: CONSTRAINT_EVIDENCE_SCHEMA_VERSION,
          evidenceId: deterministicEvidenceId(PROJECT_ID, 2),
          projectId: PROJECT_ID,
          description: 'System must not use PostgreSQL due to licensing',
          sourceType: 'legal_review',
          strength: 'strong',
          verificationStatus: 'verified',
          tags: [],
          version: 1,
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
          metadata: Object.freeze({}),
        }),
      ];
      const result = findConflictingEvidence(evidence);
      assert.equal(result.length, 1);
    });
  });
});
