import { createDurableExecutionError, isDurableExecutionMetadata, isDurableExecutionStatus, type DurableExecutionError, type DurableExecutionState, type DurableExecutionWarning, type WorkflowDefinition } from './models.js';

export type DurableValidationResult = Readonly<{
  valid: boolean;
  warnings: readonly DurableExecutionWarning[];
  errors: readonly DurableExecutionError[];
}>;

const FORBIDDEN_KEY_PATTERN = /api[_-]?key|access[_-]?token|refresh[_-]?token|authorization|password|secret|credential|cookie|set-cookie|private[_-]?key|client[_-]?secret|raw[_-]?prompt|system[_-]?prompt|developer[_-]?prompt|raw[_-]?response|provider[_-]?response|chain[_-]?of[_-]?thought|reasoning[_-]?trace|stack[_-]?trace|unsafe[_-]?output|shell[_-]?command|network[_-]?request/iu;
const FORBIDDEN_VALUE_PATTERN = /bearer\s+[a-z0-9._-]+|authorization:\s*bearer|password\s*[:=]|secret\s*[:=]|raw prompt|raw response|chain of thought|stack trace/iu;

const isPlainRecord = (value: unknown): value is Readonly<Record<string, unknown>> => {
  if (value === null || typeof value !== 'object') return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};

const scan = (value: unknown, path: string, errors: DurableExecutionError[], ancestors: WeakSet<object>): void => {
  if (typeof value === 'string') {
    if (FORBIDDEN_VALUE_PATTERN.test(value)) errors.push(createDurableExecutionError('WORKFLOW_SECURITY_UNSAFE_VALUE', `${path} contains sensitive text.`));
    return;
  }
  if (value === null || typeof value === 'number' || typeof value === 'boolean') return;
  if (typeof value === 'bigint' || typeof value === 'symbol' || typeof value === 'function' || value === undefined) {
    errors.push(createDurableExecutionError('WORKFLOW_SERIALIZATION_UNSUPPORTED_VALUE', `${path} contains an unsupported value.`));
    return;
  }
  if (!isPlainRecord(value) && !Array.isArray(value)) {
    errors.push(createDurableExecutionError('WORKFLOW_SERIALIZATION_UNSUPPORTED_OBJECT', `${path} contains an unsupported object.`));
    return;
  }
  if (ancestors.has(value)) {
    errors.push(createDurableExecutionError('WORKFLOW_SERIALIZATION_CIRCULAR', `${path} contains a circular reference.`));
    return;
  }
  ancestors.add(value);
  if (Array.isArray(value)) {
    value.forEach((item, index) => scan(item, `${path}.${index.toString()}`, errors, ancestors));
    ancestors.delete(value);
    return;
  }
  for (const [key, nested] of Object.entries(value)) {
    if (FORBIDDEN_KEY_PATTERN.test(key)) errors.push(createDurableExecutionError('WORKFLOW_SECURITY_UNSAFE_KEY', `${path}.${key} is forbidden.`));
    scan(nested, `${path}.${key}`, errors, ancestors);
  }
  ancestors.delete(value);
};

export const validateDurableSerialization = (value: unknown): DurableValidationResult => {
  const errors: DurableExecutionError[] = [];
  scan(value, 'workflow', errors, new WeakSet<object>());
  try {
    JSON.stringify(value);
  } catch {
    errors.push(createDurableExecutionError('WORKFLOW_SERIALIZATION_JSON', 'Workflow data must be JSON serializable.'));
  }
  return Object.freeze({ valid: errors.length === 0, warnings: Object.freeze([]), errors: Object.freeze(errors) });
};

export const validateWorkflowDefinition = (definition: WorkflowDefinition): DurableValidationResult => {
  const errors: DurableExecutionError[] = [];
  if (definition.schemaVersion !== '1.0') errors.push(createDurableExecutionError('WORKFLOW_SCHEMA_VERSION_INVALID', 'Workflow schemaVersion is invalid.'));
  if (definition.workflowId.trim().length === 0) errors.push(createDurableExecutionError('WORKFLOW_ID_REQUIRED', 'workflowId is required.'));
  if (definition.version.trim().length === 0) errors.push(createDurableExecutionError('WORKFLOW_VERSION_REQUIRED', 'workflow version is required.'));
  if (definition.title.trim().length === 0) errors.push(createDurableExecutionError('WORKFLOW_TITLE_REQUIRED', 'workflow title is required.'));
  if (definition.steps.length === 0) errors.push(createDurableExecutionError('WORKFLOW_STEPS_REQUIRED', 'workflow requires at least one step.'));
  const stepIds = new Set<string>();
  for (const step of definition.steps) {
    if (step.stepId.trim().length === 0) errors.push(createDurableExecutionError('WORKFLOW_STEP_ID_REQUIRED', 'stepId is required.'));
    if (stepIds.has(step.stepId)) errors.push(createDurableExecutionError('WORKFLOW_STEP_DUPLICATE', 'workflow step IDs must be unique.'));
    stepIds.add(step.stepId);
    if (step.title.trim().length === 0) errors.push(createDurableExecutionError('WORKFLOW_STEP_TITLE_REQUIRED', 'step title is required.'));
    if (step.timeoutMs !== undefined && (!Number.isInteger(step.timeoutMs) || step.timeoutMs <= 0)) errors.push(createDurableExecutionError('WORKFLOW_STEP_TIMEOUT_INVALID', 'step timeout must be a positive integer.'));
    if (!isDurableExecutionMetadata(step.metadata)) errors.push(createDurableExecutionError('WORKFLOW_STEP_METADATA_INVALID', 'step metadata is invalid.'));
  }
  for (const step of definition.steps) {
    for (const dependency of step.dependsOn) if (!stepIds.has(dependency)) errors.push(createDurableExecutionError('WORKFLOW_STEP_DEPENDENCY_MISSING', 'step dependency does not exist.'));
    if (step.compensationStepId !== undefined && !stepIds.has(step.compensationStepId)) errors.push(createDurableExecutionError('WORKFLOW_COMPENSATION_STEP_MISSING', 'compensation step does not exist.'));
  }
  if (!isDurableExecutionMetadata(definition.metadata)) errors.push(createDurableExecutionError('WORKFLOW_METADATA_INVALID', 'workflow metadata is invalid.'));
  const serialization = validateDurableSerialization(definition);
  return Object.freeze({ valid: errors.length === 0 && serialization.valid, warnings: Object.freeze([]), errors: Object.freeze([...errors, ...serialization.errors]) });
};

export const validateDurableExecutionState = (state: DurableExecutionState): DurableValidationResult => {
  const errors: DurableExecutionError[] = [];
  if (state.schemaVersion !== '1.0') errors.push(createDurableExecutionError('WORKFLOW_STATE_SCHEMA_INVALID', 'state schemaVersion is invalid.'));
  if (state.executionId.trim().length === 0) errors.push(createDurableExecutionError('WORKFLOW_EXECUTION_ID_REQUIRED', 'executionId is required.'));
  if (!isDurableExecutionStatus(state.status)) errors.push(createDurableExecutionError('WORKFLOW_STATUS_INVALID', 'state status is invalid.'));
  if (!Number.isInteger(state.version) || state.version < 1) errors.push(createDurableExecutionError('WORKFLOW_VERSION_COUNTER_INVALID', 'state version must be a positive integer.'));
  if (!isDurableExecutionMetadata(state.metadata)) errors.push(createDurableExecutionError('WORKFLOW_STATE_METADATA_INVALID', 'state metadata is invalid.'));
  const workflow = validateWorkflowDefinition(state.workflow);
  const serialization = validateDurableSerialization(state);
  return Object.freeze({ valid: errors.length === 0 && workflow.valid && serialization.valid, warnings: Object.freeze([...workflow.warnings, ...serialization.warnings]), errors: Object.freeze([...errors, ...workflow.errors, ...serialization.errors]) });
};
