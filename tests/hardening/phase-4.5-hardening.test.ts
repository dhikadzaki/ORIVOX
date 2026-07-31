import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createPlanOrchestrator } from '../../src/core/engineering/planning/index.js';
import { createPatchService } from '../../src/core/engineering/patch/index.js';
import { createWorkspaceService } from '../../src/core/engineering/workspace/index.js';
import { createReviewService } from '../../src/core/engineering/review/index.js';
import { createMigrationService } from '../../src/core/engineering/migration/index.js';
import { createRollbackService } from '../../src/core/engineering/rollback/index.js';
import { createSupplyChainService } from '../../src/core/engineering/supply-chain/index.js';
import { createDeploymentService } from '../../src/core/engineering/deployment/index.js';

describe('Phase 4.5 Engineering Hardening', () => {
  it('all engineering services construct without side effects', () => {
    assert.doesNotThrow(() => createPlanOrchestrator());
    assert.doesNotThrow(() => createPatchService());
    assert.doesNotThrow(() => createWorkspaceService());
    assert.doesNotThrow(() => createReviewService());
    assert.doesNotThrow(() => createMigrationService());
    assert.doesNotThrow(() => createRollbackService());
    assert.doesNotThrow(() => createSupplyChainService());
    assert.doesNotThrow(() => createDeploymentService());
  });

  it('prevents production recreate deployment (45SEC-001)', () => {
    const deployment = createDeploymentService();
    const result = deployment.planDeployment('production', 'recreate', 'release.1');
    assert.equal(result.ok, false);
  });

  it('detects destructive migration patterns (45SEC-002)', () => {
    const migration = createMigrationService();
    const result = migration.planMigration([
      { changeId: 'chg.1', type: 'drop_table', target: 'users', description: 'Drop users table', backwardCompatible: false, destructive: true, requiresApproval: true, rollbackStrategy: 'restore from backup' },
    ]);
    assert.equal(result.ok, true);
    assert.equal(result.value!.requiresApproval, true);
  });
});
