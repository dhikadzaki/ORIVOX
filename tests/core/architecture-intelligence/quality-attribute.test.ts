import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createQualityAttributeService, type QualityAttributeRepository } from '../../../src/core/architecture-intelligence/quality-attribute/index.js';

const createMockRepo = (): QualityAttributeRepository => ({
  saveAttribute: async () => undefined,
  loadAttribute: async () => null,
  listAttributes: async () => [],
  saveScenario: async () => undefined,
  loadScenario: async () => null,
  listScenarios: async () => [],
  saveUtilityTree: async () => undefined,
  loadUtilityTree: async () => null,
});

describe('Quality Attribute Intelligence (4.4E)', () => {
  it('creates quality attributes and scenarios', async () => {
    const svc = createQualityAttributeService(createMockRepo());
    const attr = await svc.createAttribute({ projectId: 'proj-1', name: 'Performance', definition: 'System responds within 200ms', category: 'performance' });
    assert.equal(attr.name, 'Performance');
    assert.equal(attr.category, 'performance');
    assert.ok(attr.attributeId);
    assert.equal(attr.projectId, 'proj-1');
  });

  it('creates scenarios linked to attributes', async () => {
    const svc = createQualityAttributeService(createMockRepo());
    const scenario = await svc.createScenario({ projectId: 'proj-1', attributeId: 'attr-1', title: 'Unauthorized access blocked', source: 'test', stimulus: 'Attempt', environment: 'prod', artifact: 'API', response: 'Block', responseMeasure: '100%' });
    assert.ok(scenario.scenarioId);
    assert.equal(scenario.status, 'draft');
    assert.equal(scenario.attributeId, 'attr-1');
  });
});
