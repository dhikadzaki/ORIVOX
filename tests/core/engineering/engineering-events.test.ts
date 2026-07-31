import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ENGINEERING_EVENT_TYPES,
  isEngineeringEventType,
} from '../../../src/core/engineering/events.js';

test('engineering events - defines all event types', () => {
  assert.ok(ENGINEERING_EVENT_TYPES.includes('orivox.engineering.project.created'));
  assert.ok(ENGINEERING_EVENT_TYPES.includes('orivox.engineering.run.created'));
  assert.ok(ENGINEERING_EVENT_TYPES.includes('orivox.engineering.specification.compiled'));
  assert.ok(ENGINEERING_EVENT_TYPES.includes('orivox.engineering.plan.created'));
  assert.ok(ENGINEERING_EVENT_TYPES.includes('orivox.engineering.workspace.prepared'));
  assert.ok(ENGINEERING_EVENT_TYPES.includes('orivox.engineering.code.generated'));
  assert.ok(ENGINEERING_EVENT_TYPES.includes('orivox.engineering.patch.proposed'));
  assert.ok(ENGINEERING_EVENT_TYPES.includes('orivox.engineering.patch.applied'));
  assert.ok(ENGINEERING_EVENT_TYPES.includes('orivox.engineering.build.completed'));
  assert.ok(ENGINEERING_EVENT_TYPES.includes('orivox.engineering.test.completed'));
  assert.ok(ENGINEERING_EVENT_TYPES.includes('orivox.engineering.failure.analyzed'));
  assert.ok(ENGINEERING_EVENT_TYPES.includes('orivox.engineering.review.completed'));
  assert.ok(ENGINEERING_EVENT_TYPES.includes('orivox.engineering.security.completed'));
  assert.ok(ENGINEERING_EVENT_TYPES.includes('orivox.engineering.release.created'));
  assert.ok(ENGINEERING_EVENT_TYPES.includes('orivox.engineering.deployment.started'));
  assert.ok(ENGINEERING_EVENT_TYPES.includes('orivox.engineering.deployment.completed'));
  assert.ok(ENGINEERING_EVENT_TYPES.includes('orivox.engineering.rollback.started'));
  assert.ok(ENGINEERING_EVENT_TYPES.includes('orivox.engineering.rollback.completed'));
  assert.ok(ENGINEERING_EVENT_TYPES.includes('orivox.engineering.error.occurred'));
});

test('engineering events - isEngineeringEventType', () => {
  assert.ok(isEngineeringEventType('orivox.engineering.project.created'));
  assert.ok(isEngineeringEventType('orivox.engineering.rollback.completed'));
  assert.ok(!isEngineeringEventType('orivox.engineering.unknown'));
  assert.ok(!isEngineeringEventType(null));
});
