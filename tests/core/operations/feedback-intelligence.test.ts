import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createFeedbackService, FEEDBACK_SCHEMA_VERSION } from '../../../src/core/operations/index.js';

const T0 = '2026-01-01T00:00:00.000Z';

const fb = (overrides: Record<string, unknown> = {}) => Object.freeze({
  schemaVersion: FEEDBACK_SCHEMA_VERSION,
  feedbackId: 'fb.0', source: 'support' as const, type: 'bug' as const,
  sentiment: 'negative' as const, urgency: 5, severity: 'high' as const,
  subject: 'Default', body: 'Default body',
  evidenceRef: 'ref.0', receivedAt: T0, metadata: {},
  ...overrides,
});

describe('Customer Feedback & Support Intelligence (4.6F)', () => {
  it('records and clusters feedback', () => {
    const svc = createFeedbackService();
    svc.recordFeedback(fb({ feedbackId: 'fb.1', subject: 'API timeout', body: 'API keeps timing out', type: 'complaint' as const, affectedFeature: 'api-gateway', affectedService: 'service.api', evidenceRef: 'ticket.1' }));
    svc.recordFeedback(fb({ feedbackId: 'fb.2', subject: 'Great performance', body: 'Love the new feature', sentiment: 'positive' as const, urgency: 2, severity: 'low' as const, type: 'suggestion' as const, affectedFeature: 'api-gateway', evidenceRef: 'survey.1' }));

    const all = svc.getFeedback();
    assert.equal(all.values.length, 2);

    const clusters = svc.clusterFeedback();
    assert.equal(clusters.ok, true);
    assert.ok(clusters.values.length >= 1);
  });

  it('detects duplicate feedback', () => {
    const svc = createFeedbackService();
    const feedback = fb({ feedbackId: 'fb.3', subject: 'Bug report', body: 'Found a bug', affectedFeature: 'feature.x', evidenceRef: 'bug.1' });
    svc.recordFeedback(feedback);
    const dup = svc.detectDuplicate(fb({ feedbackId: 'fb.4', subject: 'Bug report', body: 'Found a bug', affectedFeature: 'feature.x', evidenceRef: 'bug.2' }));
    assert.equal(dup.ok, true);
    assert.equal(dup.value?.isDuplicate, true);
  });
});
