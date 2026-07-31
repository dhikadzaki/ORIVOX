import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { tmpdir } from 'node:os';

import { createFileStakeholderRepository } from '../../../src/infrastructure/architecture/file-stakeholder-repository.js';
import { createFileGoalRepository } from '../../../src/infrastructure/architecture/file-goal-repository.js';
import { createStakeholderGoalService } from '../../../src/core/architecture-intelligence/stakeholder-goal/service.js';
import {
  detectMissingStakeholders,
  detectConflictingGoals,
  detectUnverifiableOutcomes,
} from '../../../src/core/architecture-intelligence/stakeholder-goal/detection.js';
import { deterministicStakeholderId, deterministicGoalId, STAKEHOLDER_GOAL_SCHEMA_VERSION } from '../../../src/core/architecture-intelligence/stakeholder-goal/types.js';
import type { Stakeholder, Goal, StakeholderRole, GoalType, GoalPriority } from '../../../src/core/architecture-intelligence/stakeholder-goal/types.js';

const PROJECT_ID = 'arch.project.test-sg';

describe('Stakeholder & Goal Modeling', () => {
  let tmpDir: string;
  let service: ReturnType<typeof createStakeholderGoalService>;

  before(async () => {
    tmpDir = path.join(tmpdir(), `orivox-test-sg-${Date.now()}`);
    await fs.mkdir(tmpDir, { recursive: true });
    const stakeholderRepo = createFileStakeholderRepository(tmpDir);
    const goalRepo = createFileGoalRepository(tmpDir);
    service = createStakeholderGoalService(stakeholderRepo, goalRepo);
  });

  after(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  describe('Service', () => {
    it('creates a stakeholder', async () => {
      const s = await service.createStakeholder({
        projectId: PROJECT_ID,
        name: 'John Doe',
        role: 'architect',
        influence: 'high',
        responsibility: ['technical'],
        concerns: ['quality', 'security'],
      });
      assert.equal(s.projectId, PROJECT_ID);
      assert.equal(s.name, 'John Doe');
      assert.equal(s.role, 'architect');
      assert.equal(s.influence, 'high');
    });

    it('creates a goal', async () => {
      const g = await service.createGoal({
        projectId: PROJECT_ID,
        name: 'Zero Downtime Deployment',
        description: 'System must support zero-downtime deployments',
        type: 'technical',
        priority: 'critical',
        desiredOutcomes: [{ description: 'Deploy without user impact', measurable: true, measurementCriteria: '0 downtime events per deployment' }],
        successCriteria: [{ description: 'Deployment completes without errors', verificationMethod: 'test' }],
      });
      assert.equal(g.projectId, PROJECT_ID);
      assert.equal(g.name, 'Zero Downtime Deployment');
      assert.equal(g.type, 'technical');
      assert.equal(g.priority, 'critical');
      assert.equal(g.desiredOutcomes.length, 1);
      assert.equal(g.successCriteria.length, 1);
    });

    it('lists stakeholders and goals by project', async () => {
      const result = await service.listByProject(PROJECT_ID);
      assert.ok(result.stakeholders.length >= 1);
      assert.ok(result.goals.length >= 1);
    });

    it('gets a goal by ID', async () => {
      const goalId = deterministicGoalId(PROJECT_ID, 'Zero Downtime Deployment');
      const g = await service.getGoal(goalId);
      assert.notEqual(g, null);
      assert.equal(g!.name, 'Zero Downtime Deployment');
    });
  });

  describe('Detection', () => {
    const makeStakeholder = (role: StakeholderRole): Stakeholder => ({
      schemaVersion: STAKEHOLDER_GOAL_SCHEMA_VERSION,
      stakeholderId: deterministicStakeholderId(PROJECT_ID, role, 1),
      projectId: PROJECT_ID,
      name: role,
      role,
      influence: 'medium',
      responsibility: [],
      concerns: [],
      tags: [],
      version: 1,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      metadata: Object.freeze({}),
    });

    const makeGoal = (name: string, type: GoalType, priority: GoalPriority = 'medium'): Goal => ({
      schemaVersion: STAKEHOLDER_GOAL_SCHEMA_VERSION,
      goalId: deterministicGoalId(PROJECT_ID, name),
      projectId: PROJECT_ID,
      name,
      description: name,
      type,
      priority,
      desiredOutcomes: [],
      successCriteria: [{ description: 'test', verificationMethod: 'test' }],
      relations: [],
      stakeholderIds: [],
      requirementCandidateIds: [],
      tags: [],
      version: 1,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      metadata: Object.freeze({}),
    });

    it('detects missing critical stakeholders', () => {
      const result = detectMissingStakeholders(
        [makeStakeholder('developer')],
        [makeGoal('G1', 'business')],
      );
      assert.ok(result.length > 0);
      const hasSponsor = result.some(d => d.detectedRole === 'sponsor');
      assert.equal(hasSponsor, true);
    });

    it('detects missing compliance officer with compliance goals', () => {
      const result = detectMissingStakeholders(
        [makeStakeholder('sponsor'), makeStakeholder('product_owner'), makeStakeholder('architect'), makeStakeholder('end_user'), makeStakeholder('security_officer')],
        [makeGoal('G1', 'compliance')],
      );
      assert.ok(result.some(d => d.detectedRole === 'compliance_officer'));
    });

    it('detects conflicting goals', () => {
      const result = detectConflictingGoals([
        makeGoal('Security', 'security', 'critical'),
        makeGoal('Performance', 'quality', 'critical'),
      ]);
      assert.ok(result.length > 0);
    });

    it('detects unverifiable outcomes', () => {
      const goalNoCriteria: Goal = {
        ...makeGoal('No Criteria', 'business'),
        successCriteria: [],
      };
      const result = detectUnverifiableOutcomes([goalNoCriteria]);
      assert.equal(result.length, 1);
    });
  });
});
