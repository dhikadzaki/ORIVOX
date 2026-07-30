import type { EngineeringProject, EngineeringProjectId, EngineeringProjectStatus, EngineeringRun, EngineeringRunId, EngineeringRunStatus, EngineeringMetadata } from '../../core/engineering/models.js';
import { ENGINEERING_SCHEMA_VERSION, createEngineeringProjectId, createEngineeringRunId, createEngineeringMetadata } from '../../core/engineering/models.js';
import { createEngineeringError, createEngineeringWarning, createEngineeringResult, createEngineeringErrorResult } from '../../core/engineering/errors.js';
import type { EngineeringResult, EngineeringWarning } from '../../core/engineering/errors.js';
import type { EngineeringProjectRepository, EngineeringRunRepository } from '../../core/engineering/repository-port.js';
import type { EngineeringExecutionContext } from '../../core/engineering/repository-port.js';

export type CreateProjectOptions = Readonly<{
  name: string;
  description: string;
  architectureProjectId?: string;
  tags?: readonly string[];
  metadata?: EngineeringMetadata;
  timestamp?: string;
}>;

export type StartRunOptions = Readonly<{
  projectId: EngineeringProjectId;
  phaseId: string;
  goal: string;
  architectureArtifactRefs?: readonly { projectId: string; artifactId: string; artifactType: string; version: number }[];
  riskLevel?: string;
  requiresApproval?: boolean;
  metadata?: EngineeringMetadata;
  timestamp?: string;
}>;

export type EngineeringProjectService = Readonly<{
  createProject(options: CreateProjectOptions): EngineeringResult<EngineeringProject>;
  getProject(projectId: EngineeringProjectId): EngineeringResult<EngineeringProject>;
  listProjects(status?: EngineeringProjectStatus): EngineeringResult<readonly EngineeringProject[]>;
  updateProjectStatus(projectId: EngineeringProjectId, status: EngineeringProjectStatus): EngineeringResult<EngineeringProject>;
  completeProject(projectId: EngineeringProjectId): EngineeringResult<EngineeringProject>;
  deleteProject(projectId: EngineeringProjectId): EngineeringResult<boolean>;
  startRun(options: StartRunOptions): EngineeringResult<EngineeringRun>;
  getRun(runId: EngineeringRunId): EngineeringResult<EngineeringRun>;
  completeRun(runId: EngineeringRunId, status?: EngineeringRunStatus): EngineeringResult<EngineeringRun>;
}>;

export const createEngineeringProjectService = (
  projectRepository: EngineeringProjectRepository,
  runRepository: EngineeringRunRepository,
  context: EngineeringExecutionContext,
): EngineeringProjectService => {
  const createProject = (options: CreateProjectOptions): EngineeringResult<EngineeringProject> => {
    const warnings: EngineeringWarning[] = [];
    const projectId = createEngineeringProjectId();
    const timestamp = options.timestamp ?? new Date().toISOString();

    if (!options.name || options.name.trim().length === 0) {
      return createEngineeringErrorResult(
        createEngineeringError('ENGINEERING_PROJECT_INVALID', 'Project name is required', undefined, 'EngineeringProjectService'),
      );
    }

    const existing = projectRepository.findByName(options.name.trim());
    if (existing.ok && existing.value) {
      return createEngineeringErrorResult(
        createEngineeringError('ENGINEERING_PROJECT_INVALID', `Project "${options.name}" already exists`, undefined, 'EngineeringProjectService'),
      );
    }

    const project: EngineeringProject = Object.freeze({
      schemaVersion: ENGINEERING_SCHEMA_VERSION,
      projectId,
      name: options.name.trim(),
      description: options.description.trim(),
      status: 'draft',
      version: 1,
      architectureProjectId: options.architectureProjectId,
      architectureArtifactRefs: Object.freeze([]),
      tags: options.tags ? Object.freeze([...options.tags]) : Object.freeze([]),
      createdAt: timestamp,
      updatedAt: timestamp,
      metadata: options.metadata ? createEngineeringMetadata(options.metadata) : createEngineeringMetadata(),
    });

    const saveResult = projectRepository.save(project);
    if (!saveResult.ok) {
      return createEngineeringErrorResult(saveResult.error!);
    }

    context.observability.emit('orivox.engineering.project.created', {
      projectId,
      name: project.name,
      timestamp,
    });

    return createEngineeringResult(project, warnings);
  };

  const getProject = (projectId: EngineeringProjectId): EngineeringResult<EngineeringProject> => {
    return projectRepository.findById(projectId);
  };

  const listProjects = (status?: EngineeringProjectStatus): EngineeringResult<readonly EngineeringProject[]> => {
    const all = projectRepository.list();
    if (!all.ok || !all.value) return createEngineeringResult(Object.freeze([]));

    if (status) {
      const filtered = Object.freeze(all.value.filter(p => p.status === status));
      return createEngineeringResult(filtered);
    }
    return all;
  };

  const updateProjectStatus = (projectId: EngineeringProjectId, status: EngineeringProjectStatus): EngineeringResult<EngineeringProject> => {
    const existing = projectRepository.findById(projectId);
    if (!existing.ok || !existing.value) {
      return createEngineeringErrorResult(
        createEngineeringError('ENGINEERING_PROJECT_NOT_FOUND', `Project not found: ${projectId}`, undefined, 'EngineeringProjectService'),
      );
    }

    const updated: EngineeringProject = Object.freeze({
      ...existing.value,
      status,
      version: existing.value.version + 1,
      completedAt: status === 'completed' ? new Date().toISOString() : existing.value.completedAt,
      updatedAt: new Date().toISOString(),
    });

    const saveResult = projectRepository.save(updated);
    if (!saveResult.ok) {
      return createEngineeringErrorResult(saveResult.error!);
    }

    context.observability.emit('orivox.engineering.project.status_changed', {
      projectId,
      oldStatus: existing.value.status,
      newStatus: status,
    });

    if (status === 'completed') {
      context.observability.emit('orivox.engineering.project.completed', { projectId });
    }

    return createEngineeringResult(updated);
  };

  const completeProject = (projectId: EngineeringProjectId): EngineeringResult<EngineeringProject> => {
    return updateProjectStatus(projectId, 'completed');
  };

  const deleteProject = (projectId: EngineeringProjectId): EngineeringResult<boolean> => {
    const existing = projectRepository.findById(projectId);
    if (!existing.ok || !existing.value) {
      return createEngineeringResult(false as const);
    }
    const result = projectRepository.delete(projectId);
    if (!result.ok) {
      return createEngineeringErrorResult(result.error!);
    }
    return createEngineeringResult(true as const);
  };

  const startRun = (options: StartRunOptions): EngineeringResult<EngineeringRun> => {
    const warnings: EngineeringWarning[] = [];
    const timestamp = options.timestamp ?? new Date().toISOString();

    const project = projectRepository.findById(options.projectId);
    if (!project.ok || !project.value) {
      return createEngineeringErrorResult(
        createEngineeringError('ENGINEERING_PROJECT_NOT_FOUND', `Project not found: ${options.projectId}`, undefined, 'EngineeringProjectService'),
      );
    }

    const runId = createEngineeringRunId();

    const effectiveRiskLevel = options.riskLevel ?? 'E1_analyze';
    const requiresApproval = options.requiresApproval ?? (
      effectiveRiskLevel === 'E5_schema_or_infrastructure_change' ||
      effectiveRiskLevel === 'E6_external_or_release_action' ||
      effectiveRiskLevel === 'E7_destructive_or_production_critical'
    );

    let approvalId: string | undefined;
    if (requiresApproval) {
      const approvalResult = context.approval.requestApproval(`start-run-${runId}`, effectiveRiskLevel, { projectId: options.projectId, phaseId: options.phaseId, goal: options.goal });
      if (approvalResult.ok && approvalResult.approvalId) {
        approvalId = approvalResult.approvalId;
      } else {
        warnings.push(createEngineeringWarning('APPROVAL_REQUIRED', `Run requires approval: ${approvalResult.error ?? 'pending'}`, 'EngineeringProjectService'));
      }
    }

    const run: EngineeringRun = Object.freeze({
      schemaVersion: ENGINEERING_SCHEMA_VERSION,
      runId,
      projectId: options.projectId,
      phaseId: options.phaseId,
      status: 'pending',
      version: 1,
      architectureArtifactRefs: options.architectureArtifactRefs
        ? Object.freeze(options.architectureArtifactRefs.map(ref => Object.freeze({ ...ref })))
        : Object.freeze([]),
      goal: options.goal,
      riskLevel: effectiveRiskLevel as EngineeringRun['riskLevel'],
      requiresApproval,
      approvalId,
      taskIds: Object.freeze([]),
      completedTaskIds: Object.freeze([]),
      failedTaskIds: Object.freeze([]),
      createdAt: timestamp,
      updatedAt: timestamp,
      metadata: options.metadata ? createEngineeringMetadata(options.metadata) : createEngineeringMetadata(),
    });

    const saveResult = runRepository.save(run);
    if (!saveResult.ok) {
      return createEngineeringErrorResult(saveResult.error!);
    }

    context.observability.emit('orivox.engineering.run.created', {
      runId,
      projectId: options.projectId,
      phaseId: options.phaseId,
      riskLevel: effectiveRiskLevel,
      timestamp,
    });

    return createEngineeringResult(run, warnings);
  };

  const getRun = (runId: EngineeringRunId): EngineeringResult<EngineeringRun> => {
    return runRepository.findById(runId);
  };

  const completeRun = (runId: EngineeringRunId, status?: EngineeringRunStatus): EngineeringResult<EngineeringRun> => {
    const existing = runRepository.findById(runId);
    if (!existing.ok || !existing.value) {
      return createEngineeringErrorResult(
        createEngineeringError('ENGINEERING_RUN_NOT_FOUND', `Run not found: ${runId}`, undefined, 'EngineeringProjectService'),
      );
    }

    const finalStatus = status ?? 'completed';

    const updated: EngineeringRun = Object.freeze({
      ...existing.value,
      status: finalStatus,
      version: existing.value.version + 1,
      completedAt: finalStatus === 'completed' || finalStatus === 'failed' || finalStatus === 'cancelled' ? new Date().toISOString() : existing.value.completedAt,
      updatedAt: new Date().toISOString(),
    });

    const saveResult = runRepository.save(updated);
    if (!saveResult.ok) {
      return createEngineeringErrorResult(saveResult.error!);
    }

    context.observability.emit('orivox.engineering.run.status_changed', {
      runId,
      oldStatus: existing.value.status,
      newStatus: finalStatus,
    });

    if (finalStatus === 'completed') {
      context.observability.emit('orivox.engineering.run.completed', { runId, projectId: existing.value.projectId });
    } else if (finalStatus === 'failed') {
      context.observability.emit('orivox.engineering.run.failed', { runId, projectId: existing.value.projectId });
    }

    return createEngineeringResult(updated);
  };

  return Object.freeze({
    createProject,
    getProject,
    listProjects,
    updateProjectStatus,
    completeProject,
    deleteProject,
    startRun,
    getRun,
    completeRun,
  });
};
