import assert from 'node:assert/strict';
import test from 'node:test';
import { createEngineeringProjectService } from '../../../src/application/engineering/engineering-project-service.js';
import type { EngineeringProject, EngineeringProjectId, EngineeringRun } from '../../../src/core/engineering/models.js';
import type { EngineeringResult } from '../../../src/core/engineering/errors.js';
import type { EngineeringProjectRepository, EngineeringRunRepository, EngineeringArtifactRepository, EngineeringExecutionContext } from '../../../src/core/engineering/repository-port.js';

const createMockProjectRepo = (): EngineeringProjectRepository => {
  const store = new Map<EngineeringProjectId, EngineeringProject>();
  return Object.freeze({
    findById: (id: EngineeringProjectId): EngineeringResult<EngineeringProject> => {
      const p = store.get(id);
      if (!p) return { ok: false, error: { code: 'ENGINEERING_PROJECT_NOT_FOUND', message: `Not found: ${id}` }, warnings: [] } as unknown as EngineeringResult<EngineeringProject>;
      return { ok: true, value: p, warnings: [] } as unknown as EngineeringResult<EngineeringProject>;
    },
    save: (p: EngineeringProject): EngineeringResult<EngineeringProject> => {
      store.set(p.projectId, p);
      return { ok: true, value: p, warnings: [] } as unknown as EngineeringResult<EngineeringProject>;
    },
    delete: (id: EngineeringProjectId): EngineeringResult<void> => {
      store.delete(id);
      return { ok: true, value: undefined, warnings: [] } as unknown as EngineeringResult<void>;
    },
    list: (): EngineeringResult<readonly EngineeringProject[]> => {
      return { ok: true, value: Object.freeze([...store.values()]), warnings: [] } as unknown as EngineeringResult<readonly EngineeringProject[]>;
    },
    findByName: (name: string): EngineeringResult<EngineeringProject | undefined> => {
      const found = [...store.values()].find(p => p.name === name);
      return { ok: true, value: found, warnings: [] } as unknown as EngineeringResult<EngineeringProject | undefined>;
    },
  });
};

const createMockRunRepo = (): EngineeringRunRepository => {
  const store = new Map<string, EngineeringRun>();
  return Object.freeze({
    findById: (id: string): EngineeringResult<EngineeringRun> => {
      const r = store.get(id);
      if (!r) return { ok: false, error: { code: 'ENGINEERING_RUN_NOT_FOUND', message: `Not found: ${id}` }, warnings: [] } as unknown as EngineeringResult<EngineeringRun>;
      return { ok: true, value: r, warnings: [] } as unknown as EngineeringResult<EngineeringRun>;
    },
    save: (r: EngineeringRun): EngineeringResult<EngineeringRun> => {
      store.set(r.runId, r);
      return { ok: true, value: r, warnings: [] } as unknown as EngineeringResult<EngineeringRun>;
    },
    delete: (id: string): EngineeringResult<void> => {
      store.delete(id);
      return { ok: true, value: undefined, warnings: [] } as unknown as EngineeringResult<void>;
    },
    findByProjectId: (_projectId: string): EngineeringResult<readonly EngineeringRun[]> => {
      return { ok: true, value: Object.freeze([]), warnings: [] } as unknown as EngineeringResult<readonly EngineeringRun[]>;
    },
    list: (): EngineeringResult<readonly EngineeringRun[]> => {
      return { ok: true, value: Object.freeze([...store.values()]), warnings: [] } as unknown as EngineeringResult<readonly EngineeringRun[]>;
    },
  });
};

const createMockArtifactRepo = (): EngineeringArtifactRepository => {
  return Object.freeze({
    findById: () => ({ ok: false, error: { code: 'ENGINEERING_ARTIFACT_NOT_FOUND', message: 'not found' }, warnings: [] }) as unknown as EngineeringResult<never>,
    save: () => ({ ok: false, error: { code: 'ENGINEERING_ARTIFACT_NOT_FOUND', message: 'not found' }, warnings: [] }) as unknown as EngineeringResult<never>,
    delete: () => ({ ok: true, value: undefined, warnings: [] }) as unknown as EngineeringResult<void>,
    findByRunId: () => ({ ok: true, value: Object.freeze([]), warnings: [] }) as unknown as EngineeringResult<readonly never[]>,
    findByKind: () => ({ ok: true, value: Object.freeze([]), warnings: [] }) as unknown as EngineeringResult<readonly never[]>,
  });
};

const createMockContext = (): EngineeringExecutionContext => ({
  projectRepository: createMockProjectRepo(),
  runRepository: createMockRunRepo(),
  artifactRepository: createMockArtifactRepo(),
  sessionManager: {
    createSession: () => ({ ok: true, sessionId: 'session-1' }),
    getSession: () => ({ ok: true, session: {} }),
  },
  durableExecution: {
    execute: () => ({ ok: true, executionId: 'exec-1' }),
    getStatus: () => ({ ok: true, status: 'completed' }),
  },
  governance: {
    validate: () => ({ ok: true, approved: true, decision: 'approved' }),
  },
  approval: {
    requestApproval: () => ({ ok: true, approvalId: 'approval-1', status: 'approved' }),
  },
  workspace: {
    prepareWorkspace: () => ({ ok: true, workspaceId: 'ws-1' }),
  },
  observability: {
    emit: () => {},
  },
});

test('engineering service - createProject', () => {
  const ctx = createMockContext();
  const service = createEngineeringProjectService(ctx.projectRepository, ctx.runRepository, ctx);

  const result = service.createProject({ name: 'Phase 4.5A', description: 'Engineering foundation' });
  assert.ok(result.ok);
  assert.ok(result.value);
  assert.strictEqual(result.value.name, 'Phase 4.5A');
  assert.strictEqual(result.value.status, 'draft');
});

test('engineering service - createProject rejects empty name', () => {
  const ctx = createMockContext();
  const service = createEngineeringProjectService(ctx.projectRepository, ctx.runRepository, ctx);

  const result = service.createProject({ name: '', description: 'desc' });
  assert.ok(!result.ok);
});

test('engineering service - createProject rejects duplicate name', () => {
  const ctx = createMockContext();
  const service = createEngineeringProjectService(ctx.projectRepository, ctx.runRepository, ctx);

  service.createProject({ name: 'Unique', description: 'desc' });
  const result = service.createProject({ name: 'Unique', description: 'desc again' });
  assert.ok(!result.ok);
});

test('engineering service - getProject', () => {
  const ctx = createMockContext();
  const service = createEngineeringProjectService(ctx.projectRepository, ctx.runRepository, ctx);

  const created = service.createProject({ name: 'Test', description: 'desc' });
  assert.ok(created.value);

  const found = service.getProject(created.value.projectId);
  assert.ok(found.ok);
  assert.strictEqual(found.value?.projectId, created.value.projectId);
});

test('engineering service - getProject not found', () => {
  const ctx = createMockContext();
  const service = createEngineeringProjectService(ctx.projectRepository, ctx.runRepository, ctx);

  const result = service.getProject('nonexistent');
  assert.ok(!result.ok);
});

test('engineering service - listProjects', () => {
  const ctx = createMockContext();
  const service = createEngineeringProjectService(ctx.projectRepository, ctx.runRepository, ctx);

  service.createProject({ name: 'A', description: 'desc' });
  service.createProject({ name: 'B', description: 'desc' });

  const all = service.listProjects();
  assert.ok(all.ok);
  assert.strictEqual(all.value?.length, 2);
});

test('engineering service - updateProjectStatus', () => {
  const ctx = createMockContext();
  const service = createEngineeringProjectService(ctx.projectRepository, ctx.runRepository, ctx);

  const created = service.createProject({ name: 'Test', description: 'desc' });
  assert.ok(created.value);

  const updated = service.updateProjectStatus(created.value.projectId, 'active');
  assert.ok(updated.ok);
  assert.strictEqual(updated.value?.status, 'active');
});

test('engineering service - completeProject', () => {
  const ctx = createMockContext();
  const service = createEngineeringProjectService(ctx.projectRepository, ctx.runRepository, ctx);

  const created = service.createProject({ name: 'Test', description: 'desc' });
  assert.ok(created.value);

  const completed = service.completeProject(created.value.projectId);
  assert.ok(completed.ok);
  assert.strictEqual(completed.value?.status, 'completed');
});

test('engineering service - deleteProject', () => {
  const ctx = createMockContext();
  const service = createEngineeringProjectService(ctx.projectRepository, ctx.runRepository, ctx);

  const created = service.createProject({ name: 'ToDelete', description: 'desc' });
  assert.ok(created.value);

  const deleted = service.deleteProject(created.value.projectId);
  assert.ok(deleted.ok);
  assert.strictEqual(deleted.value, true);

  const notFound = service.getProject(created.value.projectId);
  assert.ok(!notFound.ok);
});

test('engineering service - startRun', () => {
  const ctx = createMockContext();
  const service = createEngineeringProjectService(ctx.projectRepository, ctx.runRepository, ctx);

  const project = service.createProject({ name: 'RunTest', description: 'desc' });
  assert.ok(project.value);

  const run = service.startRun({
    projectId: project.value.projectId,
    phaseId: '45A',
    goal: 'Complete 4.5A engineering transition',
  });
  assert.ok(run.ok);
  assert.strictEqual(run.value?.projectId, project.value.projectId);
  assert.strictEqual(run.value?.status, 'pending');
  assert.strictEqual(run.value?.phaseId, '45A');
});

test('engineering service - startRun for non-existent project', () => {
  const ctx = createMockContext();
  const service = createEngineeringProjectService(ctx.projectRepository, ctx.runRepository, ctx);

  const run = service.startRun({ projectId: 'nonexistent', phaseId: '45A', goal: 'goal' });
  assert.ok(!run.ok);
});

test('engineering service - startRun with high risk requires approval', () => {
  const ctx = createMockContext();
  const service = createEngineeringProjectService(ctx.projectRepository, ctx.runRepository, ctx);

  const project = service.createProject({ name: 'HighRisk', description: 'desc' });
  assert.ok(project.value);

  const run = service.startRun({
    projectId: project.value.projectId,
    phaseId: '45Z',
    goal: 'Production deployment',
    riskLevel: 'E7_destructive_or_production_critical',
  });
  assert.ok(run.ok);
  assert.strictEqual(run.value?.riskLevel, 'E7_destructive_or_production_critical');
  assert.ok(run.value?.requiresApproval);
});

test('engineering service - completeRun', () => {
  const ctx = createMockContext();
  const service = createEngineeringProjectService(ctx.projectRepository, ctx.runRepository, ctx);

  const project = service.createProject({ name: 'CompleteRun', description: 'desc' });
  assert.ok(project.value);

  const run = service.startRun({ projectId: project.value.projectId, phaseId: '45A', goal: 'goal' });
  assert.ok(run.value);

  const completed = service.completeRun(run.value.runId, 'completed');
  assert.ok(completed.ok);
  assert.strictEqual(completed.value?.status, 'completed');
});

test('engineering service - completeRun with failed status', () => {
  const ctx = createMockContext();
  const service = createEngineeringProjectService(ctx.projectRepository, ctx.runRepository, ctx);

  const project = service.createProject({ name: 'FailRun', description: 'desc' });
  assert.ok(project.value);

  const run = service.startRun({ projectId: project.value.projectId, phaseId: '45A', goal: 'goal' });
  assert.ok(run.value);

  const failed = service.completeRun(run.value.runId, 'failed');
  assert.ok(failed.ok);
  assert.strictEqual(failed.value?.status, 'failed');
});
