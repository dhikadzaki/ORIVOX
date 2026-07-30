import type { OpsWorkflow, OpsWorkflowStage } from '../models.js';
import type { OperationsMetadata } from '../product/product-models.js';

const STAGES: readonly OpsWorkflowStage[] = Object.freeze([
  'observe', 'validate', 'assess_health', 'detect_anomaly',
  'create_incident', 'investigate', 'propose_remediation',
  'approve', 'execute', 'verify', 'review', 'learn',
]);

const STAGE_ORDER: Readonly<Record<OpsWorkflowStage, number>> = Object.freeze(
  Object.fromEntries(STAGES.map((s, i) => [s, i])) as Record<OpsWorkflowStage, number>,
);

export type WorkflowResult<T = OpsWorkflow> = Readonly<{
  ok: boolean;
  value?: T;
  errors: readonly { code: string; message: string }[];
}>;

const okResult = <T>(value: T): WorkflowResult<T> => Object.freeze({
  ok: true, value: structuredClone(value) as T, errors: Object.freeze([]),
});

const failResult = (code: string, msg: string): WorkflowResult<never> => Object.freeze({
  ok: false, errors: Object.freeze([{ code, message: msg }]),
});

export type OpsWorkflowService = Readonly<{
  createWorkflow(workflowId: string, incidentId?: string, metadata?: OperationsMetadata): WorkflowResult<OpsWorkflow>;
  advanceStage(workflowId: string): WorkflowResult<OpsWorkflow>;
  pauseWorkflow(workflowId: string): WorkflowResult<OpsWorkflow>;
  resumeWorkflow(workflowId: string): WorkflowResult<OpsWorkflow>;
  getWorkflow(workflowId: string): WorkflowResult<OpsWorkflow>;
  listWorkflows(): WorkflowResult<OpsWorkflow>;
  resetWorkflow(workflowId: string): WorkflowResult<OpsWorkflow>;
}>;

export const createOpsWorkflowService = (): OpsWorkflowService => {
  let workflows = Object.freeze([] as OpsWorkflow[]);

  const readWorkflow = (id: string): OpsWorkflow | undefined => workflows.find((w) => w.workflowId === id);
  const storeWorkflow = (w: OpsWorkflow): void => {
    workflows = Object.freeze([
      ...workflows.filter((x) => x.workflowId !== w.workflowId),
      structuredClone(w) as OpsWorkflow,
    ].sort((a, b) => a.workflowId.localeCompare(b.workflowId)));
  };

  const service: OpsWorkflowService = Object.freeze({
    createWorkflow: (workflowId, incidentId, metadata): WorkflowResult<OpsWorkflow> => {
      if (readWorkflow(workflowId) !== undefined) return failResult('WORKFLOW_DUPLICATE', 'Workflow already exists.');
      const workflow: OpsWorkflow = Object.freeze({
        workflowId,
        version: 1,
        stages: STAGES,
        maxIterations: 3,
        maxCost: 1000,
        currentStage: 'observe',
        status: 'running',
        ...(incidentId === undefined ? {} : { incidentId }),
        metadata: Object.freeze(metadata ?? {}),
      });
      storeWorkflow(workflow);
      return okResult(workflow);
    },
    advanceStage: (workflowId): WorkflowResult<OpsWorkflow> => {
      const current = readWorkflow(workflowId);
      if (current === undefined) return failResult('WORKFLOW_NOT_FOUND', 'Workflow was not found.');
      if (current.status !== 'running') return failResult('WORKFLOW_NOT_RUNNING', 'Workflow must be running to advance.');
      const currentIdx = STAGE_ORDER[current.currentStage];
      if (currentIdx >= STAGES.length - 1) {
        const completed: OpsWorkflow = Object.freeze({ ...current, status: 'completed', metadata: Object.freeze({ ...current.metadata, completedAt: new Date().toISOString() }) });
        storeWorkflow(completed);
        return okResult(completed);
      }
      const nextStage = STAGES[currentIdx + 1];
      const advanced: OpsWorkflow = Object.freeze({ ...current, currentStage: nextStage, metadata: Object.freeze({}) });
      storeWorkflow(advanced);
      return okResult(advanced);
    },
    pauseWorkflow: (workflowId): WorkflowResult<OpsWorkflow> => {
      const current = readWorkflow(workflowId);
      if (current === undefined) return failResult('WORKFLOW_NOT_FOUND', 'Workflow was not found.');
      if (current.status !== 'running') return failResult('WORKFLOW_NOT_RUNNING', 'Only running workflows can be paused.');
      const paused: OpsWorkflow = Object.freeze({ ...current, status: 'paused' });
      storeWorkflow(paused);
      return okResult(paused);
    },
    resumeWorkflow: (workflowId): WorkflowResult<OpsWorkflow> => {
      const current = readWorkflow(workflowId);
      if (current === undefined) return failResult('WORKFLOW_NOT_FOUND', 'Workflow was not found.');
      if (current.status !== 'paused') return failResult('WORKFLOW_NOT_PAUSED', 'Only paused workflows can be resumed.');
      const resumed: OpsWorkflow = Object.freeze({ ...current, status: 'running' });
      storeWorkflow(resumed);
      return okResult(resumed);
    },
    getWorkflow: (workflowId): WorkflowResult<OpsWorkflow> => {
      const wf = readWorkflow(workflowId);
      if (wf === undefined) return failResult('WORKFLOW_NOT_FOUND', 'Workflow was not found.');
      return okResult(wf);
    },
    listWorkflows: (): WorkflowResult<OpsWorkflow> =>
      okResult(Object.freeze(workflows.map((w) => structuredClone(w) as OpsWorkflow)) as unknown as OpsWorkflow),
    resetWorkflow: (workflowId): WorkflowResult<OpsWorkflow> => {
      const current = readWorkflow(workflowId);
      if (current === undefined) return failResult('WORKFLOW_NOT_FOUND', 'Workflow was not found.');
      const reset: OpsWorkflow = Object.freeze({ ...current, currentStage: 'observe', status: 'running', version: current.version + 1 });
      storeWorkflow(reset);
      return okResult(reset);
    },
  });

  return service;
};
