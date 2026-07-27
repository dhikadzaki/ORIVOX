import { describe, it } from 'node:test';
import assert from 'node:assert';

import * as brainApi from '../../../src/core/brain/index.js';
import {
  createBundledKnowledgePackageSource,
  createBrainRegistry,
  createCortex,
  createKnowledge,
  createKnowledgeIndex,
  createPermanentKnowledgeRegistry,
  createMemory,
  createMemoryEntry,
  createContext,
  createAttention,
  createValidation,
  createDecision,
  createPlanner,
  createState,
  createLearning,
  createRetrieval,
} from '../../../src/core/brain/index.js';

describe('Brain Core Architecture', () => {
  it('exports a lazy registry factory without an eager singleton', () => {
    assert.strictEqual('brainRegistry' in brainApi, false);
    assert.strictEqual(typeof brainApi.createBrainRegistry, 'function');
  });

  it('registry creates isolated brain modules', () => {
    const brain = createBrainRegistry();

    assert(brain.knowledge);
    assert(brain.memory);
    assert(brain.retrieval);
    assert(brain.context);
    assert(brain.attention);
    assert(brain.reasoning);
    assert(brain.validation);
    assert(brain.decision);
    assert(brain.planner);
    assert(brain.state);
    assert(brain.learning);
  });

  it('knowledge is read-only and returns architecture data', () => {
    const knowledge = createKnowledge();

    assert(knowledge.getPrinciples().length > 0);
    assert(knowledge.getStyles().length > 0);
    assert(knowledge.getTechnologies().length > 0);
    assert(knowledge.getSummary().principles > 0);
  });

  it('builds local search indexes from a supplied repository', () => {
    const repository = createPermanentKnowledgeRegistry();
    const knowledgePackage =
      createBundledKnowledgePackageSource().loadPackage(
        'architecture-foundations'
      );
    assert(knowledgePackage);
    repository.installPackage(knowledgePackage);

    const knowledge = createKnowledge({ repository });
    const results = knowledge.search({ text: 'modularity' });
    const relationships = knowledge.traverseRelationships({
      recordId: 'architecture.foundation.separation-of-concerns',
    });

    assert(
      results.some(
        (result) => result.record.id === 'architecture.foundation.modularity'
      )
    );
    assert(
      relationships.some(
        (result) => result.record.id === 'architecture.foundation.modularity'
      )
    );
  });

  it('memory stores and retrieves entries', () => {
    const memory = createMemory();
    const entry = createMemoryEntry('project', 'Patient admission workflow', [
      'hospital',
    ]);

    memory.store(entry);
    const results = memory.retrieve({ keywords: ['patient'] });

    assert.strictEqual(results.length, 1);
    assert.strictEqual(results[0].content, entry.content);
  });

  it('memory clones entries and returns no matches for empty keywords', () => {
    const memory = createMemory();
    const entry = createMemoryEntry('project', 'Original project context', [
      'original',
    ]);
    memory.store(entry);

    entry.content = 'Changed by caller';
    entry.tags.push('changed');
    const firstRead = memory.getById(entry.id);
    assert(firstRead);
    assert.strictEqual(firstRead.content, 'Original project context');
    assert.deepStrictEqual(firstRead.tags, ['original']);

    firstRead.tags.push('changed on read');
    assert.deepStrictEqual(memory.getById(entry.id)?.tags, ['original']);
    assert.deepStrictEqual(memory.retrieve({ keywords: [] }), []);
    assert.deepStrictEqual(memory.retrieve({ keywords: ['   '] }), []);
  });

  it('bounds memory retention without deleting the newest entries', () => {
    const memory = createMemory({ maxEntries: 2 });
    memory.store(createMemoryEntry('history', 'first', []));
    const second = createMemoryEntry('history', 'second', []);
    const third = createMemoryEntry('history', 'third', []);
    memory.store(second);
    memory.store(third);

    assert.deepStrictEqual(
      memory.getAll().map((entry) => entry.content),
      ['second', 'third']
    );
    assert.strictEqual(memory.hasContent('FIRST'), false);
    assert.strictEqual(memory.hasContent(' Second '), true);

    memory.store({ ...second, content: 'replacement' });
    assert.strictEqual(memory.hasContent('second'), false);
    assert.strictEqual(memory.hasContent('replacement'), true);
  });

  it('context stores temporary project information', () => {
    const context = createContext();
    context.set('domain', 'healthcare');
    context.set('requirements', ['patient records', 'appointments']);

    assert.strictEqual(context.get('domain'), 'healthcare');
    assert.deepStrictEqual(context.get('requirements'), [
      'patient records',
      'appointments',
    ]);
  });

  it('context clones nested values on ingress and egress', () => {
    const context = createContext();
    const project = { settings: { region: 'ap-southeast-1' } };
    context.set('project', project);

    project.settings.region = 'changed-at-source';
    const firstRead = context.get<typeof project>('project');
    assert(firstRead);
    assert.strictEqual(firstRead.settings.region, 'ap-southeast-1');

    firstRead.settings.region = 'changed-on-read';
    assert.strictEqual(
      context.get<typeof project>('project')?.settings.region,
      'ap-southeast-1'
    );

    const snapshot = context.snapshot();
    (snapshot.project as typeof project).settings.region = 'changed-in-snapshot';
    assert.strictEqual(
      context.get<typeof project>('project')?.settings.region,
      'ap-southeast-1'
    );
  });

  it('reasoning safely formats circular context constraints', () => {
    const brain = createBrainRegistry();
    const constraints: { name: string; self?: unknown } = {
      name: 'regional boundary',
    };
    constraints.self = constraints;
    brain.context.set('constraints', constraints);

    const conclusions = brain.reasoning.reason(
      'Apply regional boundary constraints',
      brain.retrieval,
      brain.context,
      brain.attention
    );

    assert(
      conclusions.some(
        (conclusion) =>
          conclusion.id === 'c-context-constraints' &&
          conclusion.content.includes('[Circular]')
      )
    );
  });

  it('attention computes priorities from a request', () => {
    const attention = createAttention();
    const context = createContext();
    const priorities = attention.focus('Design a secure hospital system', context);

    const security = priorities.find((p) => p.dimension === 'Security');
    assert(security);
    assert(security.weight > 0);
  });

  it('reasoning produces conclusions without storing knowledge', () => {
    const brain = createBrainRegistry();
    const conclusions = brain.reasoning.reason(
      'Design a secure hospital system',
      brain.retrieval,
      brain.context,
      brain.attention
    );

    assert(conclusions.length > 0);
    assert(conclusions.every((c) => c.content.length > 0));
  });

  it('validation reports issues for missing context', () => {
    const validation = createValidation();
    const context = createContext();
    const issues = validation.validate([], context);

    assert(issues.some((i) => i.code === 'MISSING_DOMAIN'));
    assert(issues.some((i) => i.code === 'MISSING_REQUIREMENTS'));
  });

  it('decision selects a final conclusion', () => {
    const decision = createDecision();
    const conclusion = {
      id: 'c-1',
      source: 'test',
      content: 'Use modular monolith',
      confidence: 80,
    };
    const output = decision.decide([conclusion], []);

    assert.strictEqual(output.selected, 'Use modular monolith');
    assert(output.confidence > 0);
  });

  it('planner creates a deterministic thinking plan', () => {
    const planner = createPlanner();
    const plan = planner.createPlan('Design a secure hospital system');

    assert(plan.stages.length > 0);
    assert(plan.stages.some((s) => s.module === 'reasoning'));
    assert(plan.stages.some((s) => s.module === 'decision'));
  });

  it('state tracks brain activity', () => {
    const state = createState();
    assert.strictEqual(state.getState(), 'Idle');

    state.setState('Reasoning');
    assert.strictEqual(state.getState(), 'Reasoning');
    assert(state.getHistory().includes('Reasoning'));
  });

  it('bounds state history while retaining the current state', () => {
    const state = createState({ maxHistory: 3 });
    state.setState('Understanding');
    state.setState('Retrieving');
    state.setState('Reasoning');
    state.setState('Validating');

    assert.deepStrictEqual(state.getHistory(), [
      'Retrieving',
      'Reasoning',
      'Validating',
    ]);
    assert.strictEqual(state.getState(), 'Validating');
  });

  it('learning stores candidates in memory without modifying knowledge', () => {
    const knowledge = createKnowledge();
    const memory = createMemory();
    const learning = createLearning(knowledge, memory);
    const before = knowledge.getPrinciples().length;

    const result = learning.propose({
      id: 'lc-1',
      category: 'project',
      content: 'Unique project memory entry',
      tags: ['test'],
    });

    assert(result.approved);
    assert(result.storedInMemory);
    assert.strictEqual(knowledge.getPrinciples().length, before);
  });

  it('learning rejects blank and installed permanent knowledge duplicates', () => {
    const brain = createBrainRegistry();
    const permanentRecord = brain.knowledge.getRecordById(
      'architecture.foundation.modularity'
    );
    assert(permanentRecord);
    const memoryCount = brain.memory.getAll().length;

    const blank = brain.learning.propose({
      id: 'lc-blank',
      category: 'project',
      content: '  \n  ',
      tags: [],
    });
    const duplicateName = brain.learning.propose({
      id: 'lc-permanent-name',
      category: 'architecture',
      content: permanentRecord.name,
      tags: [],
    });
    const duplicateDescription = brain.learning.propose({
      id: 'lc-permanent-description',
      category: 'architecture',
      content: permanentRecord.description,
      tags: [],
    });
    const duplicateAlternative = brain.learning.propose({
      id: 'lc-permanent-alternative',
      category: 'architecture',
      content: permanentRecord.alternatives[0],
      tags: [],
    });
    const duplicatePattern = brain.learning.propose({
      id: 'lc-legacy-pattern',
      category: 'architecture',
      content: brain.knowledge.getPatterns()[0].name,
      tags: [],
    });

    assert.strictEqual(blank.approved, false);
    assert.strictEqual(blank.storedInMemory, false);
    assert.strictEqual(duplicateName.approved, false);
    assert.strictEqual(duplicateDescription.approved, false);
    assert.strictEqual(duplicateAlternative.approved, false);
    assert.strictEqual(duplicatePattern.approved, false);
    assert.strictEqual(brain.memory.getAll().length, memoryCount);
  });

  it('learning detects duplicates beyond the search result limit', () => {
    const brain = createBrainRegistry();
    const template = brain.knowledge.getRecordById(
      'architecture.foundation.modularity'
    );
    assert(template);
    const records = Array.from({ length: 101 }, (_, index) => ({
      ...structuredClone(template),
      id: `test.record.${String(index).padStart(3, '0')}`,
      name: index === 100 ? 'Duplicate beyond one hundred' : `Record ${index}`,
    }));
    const knowledge = {
      ...createKnowledge(),
      getAllRecords: () => structuredClone(records),
    };
    const learning = createLearning(knowledge, createMemory());

    const result = learning.propose({
      id: 'lc-beyond-limit',
      category: 'architecture',
      content: 'Duplicate beyond one hundred',
      tags: [],
    });

    assert.strictEqual(result.approved, false);
    assert.strictEqual(result.reason, 'Candidate duplicates existing knowledge.');
  });

  it('refreshes the duplicate index only when knowledge changes', () => {
    const brain = createBrainRegistry();
    const template = brain.knowledge.getRecordById(
      'architecture.foundation.modularity'
    );
    assert(template);
    let revision = 0;
    let recordReads = 0;
    const records = [structuredClone(template)];
    const knowledge = {
      ...createKnowledge(),
      getRevision: () => revision,
      getAllRecords: () => {
        recordReads += 1;
        return structuredClone(records);
      },
    };
    const learning = createLearning(knowledge, createMemory());
    assert.strictEqual(recordReads, 1);

    assert(
      learning.propose({
        id: 'lc-cache-one',
        category: 'project',
        content: 'First unique proposal',
        tags: [],
      }).approved
    );
    assert(
      learning.propose({
        id: 'lc-cache-two',
        category: 'project',
        content: 'Second unique proposal',
        tags: [],
      }).approved
    );
    assert.strictEqual(recordReads, 1);

    records.push({
      ...structuredClone(template),
      id: 'test.record.revision',
      name: 'Knowledge added after revision',
    });
    revision += 1;
    const duplicate = learning.propose({
      id: 'lc-after-revision',
      category: 'architecture',
      content: 'Knowledge added after revision',
      tags: [],
    });

    assert.strictEqual(duplicate.approved, false);
    assert.strictEqual(recordReads, 2);
  });

  it('retrieval searches knowledge and memory by keyword', () => {
    const knowledge = createKnowledge();
    const memory = createMemory();
    const retrieval = createRetrieval(knowledge, memory);
    const results = retrieval.search('security hospital');

    assert(results.length > 0);
    assert(results.every((r) => r.relevance > 0));
  });

  it('retrieval supports Unicode terms and rejects requests without terms', () => {
    const memory = createMemory();
    memory.store(
      createMemoryEntry(
        'project',
        'Проектирование надёжной системы',
        ['архитектура']
      )
    );
    const retrieval = createRetrieval(createKnowledge(), memory);

    const results = retrieval.search('надёжной');

    assert(
      results.some(
        (result) =>
          result.source === 'memory' &&
          result.content === 'Проектирование надёжной системы'
      )
    );
    assert.deepStrictEqual(retrieval.search('... !!!'), []);
  });

  it('retrieves Unicode permanent knowledge beyond one hundred records', () => {
    const brain = createBrainRegistry();
    const template = brain.knowledge.getRecordById(
      'architecture.foundation.modularity'
    );
    assert(template);
    const records = Array.from({ length: 101 }, (_, index) => ({
      ...structuredClone(template),
      id: `test.unicode.${String(index).padStart(3, '0')}`,
      name: index === 100 ? 'Архитектура системы' : `Record ${index}`,
      summary: index === 100 ? 'Надёжное проектирование' : `Summary ${index}`,
      description: index === 100 ? 'Масштабируемая платформа' : `Detail ${index}`,
    }));
    const index = createKnowledgeIndex();
    index.rebuild(records);
    const knowledge = {
      ...createKnowledge(),
      getAllRecords: () => structuredClone(records),
      search: (query: Parameters<typeof index.search>[0]) => index.search(query),
    };
    const retrieval = createRetrieval(knowledge, createMemory());

    const results = retrieval.search('архитектура');

    assert(
      results.some(
        (result) => result.knowledgeId === 'test.unicode.100'
      )
    );
  });

  it('retrieval deduplicates legacy concepts in favor of permanent records', () => {
    const brain = createBrainRegistry();
    const matches = brain.retrieval
      .search('separation of concerns')
      .filter((result) => result.content === 'Separation of Concerns');

    assert.strictEqual(matches.length, 1);
    assert.strictEqual(
      matches[0].knowledgeId,
      'architecture.foundation.separation-of-concerns'
    );
  });

  it('cortex orchestrates a thinking pipeline', () => {
    const brain = createBrainRegistry();
    const cortex = createCortex(brain);
    let planCreated = false;
    const createPlan = brain.planner.createPlan;
    const setState = brain.state.setState;
    brain.planner.createPlan = (request) => {
      planCreated = true;
      return createPlan(request);
    };
    brain.state.setState = (state) => {
      assert(planCreated);
      setState(state);
    };

    const result = cortex.think({
      id: 'req-1',
      request: 'Design a secure hospital system',
      projectContext: { domain: 'healthcare', requirements: ['patient records'] },
    });

    assert.strictEqual(result.requestId, 'req-1');
    assert.strictEqual(result.state, 'Finished');
    assert(result.conclusions.length > 0);
    assert(result.response.length > 0);
    assert(result.plan.stages.length > 0);
    assert.strictEqual(
      result.plan.currentStageIndex,
      result.plan.stages.length - 1
    );
  });

  it('cortex isolates context between requests', () => {
    const brain = createBrainRegistry();
    const cortex = createCortex(brain);

    cortex.think({
      id: 'req-context-1',
      request: 'Design a secure clinical system',
      projectContext: {
        domain: 'healthcare',
        requirements: ['patient records'],
      },
    });
    const result = cortex.think({
      id: 'req-context-2',
      request: 'Assess a low-cost publishing workflow',
      projectContext: { requirements: ['article review'] },
    });

    assert(result.issues.some((issue) => issue.code === 'MISSING_DOMAIN'));
    assert.strictEqual(brain.context.get('domain'), undefined);
    assert(
      result.conclusions.every(
        (conclusion) => !conclusion.content.includes('healthcare')
      )
    );
  });

  it('cortex retrieval telemetry is never selected by reasoning', () => {
    const brain = createBrainRegistry();
    const cortex = createCortex(brain);
    const request = {
      id: 'req-telemetry',
      request: 'quasarflux sentinelword',
    };

    const first = cortex.think(request);
    const second = cortex.think(request);

    for (const result of [first, second]) {
      assert(
        result.conclusions.every(
          (conclusion) => !conclusion.content.includes('Retrieved ')
        )
      );
    }
  });

  it('cortex clears context and returns to Idle after an exception', () => {
    const brain = createBrainRegistry();
    const cortex = createCortex(brain);
    const reason = brain.reasoning.reason;
    brain.reasoning.reason = () => {
      throw new Error('reasoning failed');
    };

    assert.throws(
      () =>
        cortex.think({
          id: 'req-error',
          request: 'Trigger a reasoning failure',
          projectContext: { domain: 'should-be-cleared' },
        }),
      /reasoning failed/
    );
    assert.strictEqual(brain.context.getAll().length, 0);
    assert.strictEqual(brain.state.getState(), 'Idle');

    brain.reasoning.reason = reason;
    const recovered = cortex.think({
      id: 'req-recovered',
      request: 'Design a reliable recovery workflow',
    });
    assert.strictEqual(recovered.state, 'Finished');
  });

  it('cortex reset clears context and memory', () => {
    const brain = createBrainRegistry();
    const cortex = createCortex(brain);
    brain.context.set('domain', 'healthcare');
    brain.memory.store(createMemoryEntry('project', 'test', []));

    cortex.reset();

    assert.strictEqual(brain.context.getAll().length, 0);
    assert.strictEqual(brain.memory.getAll().length, 0);
  });

  it('brain modules do not directly depend on each other through concrete implementations', () => {
    const memory = createMemory();
    const knowledge = createKnowledge();
    const retrieval = createRetrieval(knowledge, memory);

    assert.strictEqual(typeof retrieval.search, 'function');
    assert.strictEqual(typeof memory.store, 'function');
    assert.strictEqual(typeof knowledge.getPrinciples, 'function');
  });
});
