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
});
