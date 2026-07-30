import type { EngineeringProject, EngineeringRun, EngineeringArtifact, EngineeringProjectId, EngineeringRunId, EngineeringArtifactId, EngineeringMetadata } from './models.js';
import type { EngineeringResult } from './errors.js';

export type EngineeringProjectRepository = Readonly<{
  findById(projectId: EngineeringProjectId): EngineeringResult<EngineeringProject>;
  save(project: EngineeringProject): EngineeringResult<EngineeringProject>;
  delete(projectId: EngineeringProjectId): EngineeringResult<void>;
  list(): EngineeringResult<readonly EngineeringProject[]>;
  findByName(name: string): EngineeringResult<EngineeringProject | undefined>;
}>;

export type EngineeringRunRepository = Readonly<{
  findById(runId: EngineeringRunId): EngineeringResult<EngineeringRun>;
  save(run: EngineeringRun): EngineeringResult<EngineeringRun>;
  delete(runId: EngineeringRunId): EngineeringResult<void>;
  findByProjectId(projectId: EngineeringProjectId): EngineeringResult<readonly EngineeringRun[]>;
  list(): EngineeringResult<readonly EngineeringRun[]>;
}>;

export type EngineeringArtifactRepository = Readonly<{
  findById(artifactId: EngineeringArtifactId): EngineeringResult<EngineeringArtifact>;
  save(artifact: EngineeringArtifact): EngineeringResult<EngineeringArtifact>;
  delete(artifactId: EngineeringArtifactId): EngineeringResult<void>;
  findByRunId(runId: EngineeringRunId): EngineeringResult<readonly EngineeringArtifact[]>;
  findByKind(kind: string): EngineeringResult<readonly EngineeringArtifact[]>;
}>;

export type EngineeringExecutionContext = Readonly<{
  projectRepository: EngineeringProjectRepository;
  runRepository: EngineeringRunRepository;
  artifactRepository: EngineeringArtifactRepository;
  sessionManager: Readonly<{
    createSession(input: Readonly<{ type?: string; status?: string; safeSummary?: string; tags?: readonly string[]; metadata?: EngineeringMetadata }>): Readonly<{ ok: boolean; sessionId?: string; error?: string }>;
    getSession(sessionId: string): Readonly<{ ok: boolean; session?: unknown; error?: string }>;
  }>;
  durableExecution: Readonly<{
    execute(workflow: string, input: unknown): Readonly<{ ok: boolean; executionId?: string; error?: string }>;
    getStatus(executionId: string): Readonly<{ ok: boolean; status?: string; error?: string }>;
  }>;
  governance: Readonly<{
    validate(decision: string, context: unknown): Readonly<{ ok: boolean; approved: boolean; decision?: string; error?: string }>;
  }>;
  approval: Readonly<{
    requestApproval(action: string, riskLevel: string, context: unknown): Readonly<{ ok: boolean; approvalId?: string; status?: string; error?: string }>;
  }>;
  workspace: Readonly<{
    prepareWorkspace(runId: string, scope: Readonly<{ pathScope?: string[]; commandAllowlist?: string[]; envAllowlist?: string[] }>): Readonly<{ ok: boolean; workspaceId?: string; error?: string }>;
  }>;
  observability: Readonly<{
    emit(eventType: string, payload: Readonly<Record<string, unknown>>): void;
  }>;
}>;
