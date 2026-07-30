import type { RequirementCandidate, RequirementCandidateStatus, RequirementDiscoveryType, RequirementPriority, IngestionSource, RequirementRelation, DetectionIssue } from './types.js';
import { REQUIREMENT_DISCOVERY_SCHEMA_VERSION, isRequirementDiscoveryType, deterministicRequirementCandidateId } from './types.js';
import { runAllDetections, type DetectionContext } from './detection.js';

export interface RequirementCandidateRepository {
  exists(candidateId: string): Promise<boolean>;
  load(candidateId: string): Promise<RequirementCandidate | null>;
  save(candidate: RequirementCandidate): Promise<void>;
  listByProject(projectId: string): Promise<readonly RequirementCandidate[]>;
  listByType(projectId: string, type: RequirementDiscoveryType): Promise<readonly RequirementCandidate[]>;
  updateStatus(candidateId: string, status: RequirementCandidateStatus, timestamp: string): Promise<RequirementCandidate | null>;
  addRelation(candidateId: string, relation: RequirementRelation): Promise<RequirementCandidate | null>;
  addDetection(candidateId: string, detection: DetectionIssue): Promise<RequirementCandidate | null>;
  delete(candidateId: string): Promise<boolean>;
}

export type IngestRawInputOptions = Readonly<{
  projectId: string;
  title: string;
  description: string;
  type: RequirementDiscoveryType;
  priority?: RequirementPriority;
  tags?: readonly string[];
  ingestionSource?: IngestionSource;
  sourceRef?: string;
  timestamp?: string;
}>;

export type CandidateValidationResult = Readonly<{
  valid: boolean;
  issues: readonly string[];
}>;

export const validateCandidateInput = (input: IngestRawInputOptions): CandidateValidationResult => {
  const issues: string[] = [];
  if (!input.projectId || input.projectId.trim().length === 0) issues.push('projectId is required');
  if (!input.title || input.title.trim().length === 0) issues.push('title is required');
  if (!input.description || input.description.trim().length === 0) issues.push('description is required');
  if (!isRequirementDiscoveryType(input.type)) issues.push(`invalid type: ${String(input.type)}`);
  return { valid: issues.length === 0, issues: Object.freeze(issues) };
};

export interface RequirementDiscoveryService {
  ingestRaw(options: IngestRawInputOptions): Promise<RequirementCandidate>;
  confirmCandidate(candidateId: string, timestamp?: string): Promise<RequirementCandidate | null>;
  approveCandidate(candidateId: string, timestamp?: string): Promise<RequirementCandidate | null>;
  rejectCandidate(candidateId: string, timestamp?: string): Promise<RequirementCandidate | null>;
  getCandidate(candidateId: string): Promise<RequirementCandidate | null>;
  listByProject(projectId: string): Promise<readonly RequirementCandidate[]>;
  detectIssues(candidateId: string): Promise<RequirementCandidate | null>;
}

export const createRequirementDiscoveryService = (
  repository: RequirementCandidateRepository,
): RequirementDiscoveryService => {
  const getContext = async (projectId: string, excludeId?: string): Promise<DetectionContext> => {
    const candidates = await repository.listByProject(projectId);
    return {
      candidates: excludeId ? Object.freeze(candidates.filter(c => c.candidateId !== excludeId)) : Object.freeze([...candidates]),
      existingRelations: Object.freeze(candidates.flatMap(c => c.relations)),
    };
  };

  const ingestRaw = async (options: IngestRawInputOptions): Promise<RequirementCandidate> => {
    const validation = validateCandidateInput(options);
    if (!validation.valid) {
      throw new Error(`Invalid input: ${validation.issues.join(', ')}`);
    }

    const timestamp = options.timestamp ?? new Date().toISOString();
    const projectCandidates = await repository.listByProject(options.projectId);
    const candidateIndex = projectCandidates.length;
    const candidateId = deterministicRequirementCandidateId(options.projectId, options.type, candidateIndex + 1);

    const candidate: RequirementCandidate = Object.freeze({
      schemaVersion: REQUIREMENT_DISCOVERY_SCHEMA_VERSION,
      candidateId,
      projectId: options.projectId,
      type: options.type,
      status: 'raw',
      priority: options.priority ?? 'medium',
      title: options.title.trim(),
      description: options.description.trim(),
      ingestionSource: options.ingestionSource ?? 'raw_input',
      sourceRef: options.sourceRef,
      relations: Object.freeze([]),
      detections: Object.freeze([]),
      tags: options.tags ? Object.freeze([...options.tags]) : Object.freeze([]),
      version: 1,
      createdAt: timestamp,
      updatedAt: timestamp,
      metadata: Object.freeze({}),
    });

    await repository.save(candidate);
    return candidate;
  };

  const confirmCandidate = async (candidateId: string, timestamp?: string): Promise<RequirementCandidate | null> => {
    const t = timestamp ?? new Date().toISOString();
    const updated = await repository.updateStatus(candidateId, 'confirmed', t);
    if (updated) {
      const detections = runAllDetections(updated, await getContext(updated.projectId, candidateId));
      for (const issue of detections.issues) {
        await repository.addDetection(candidateId, issue);
      }
      for (const relation of detections.relations) {
        await repository.addRelation(candidateId, relation);
      }
    }
    return updated;
  };

  const approveCandidate = async (candidateId: string, timestamp?: string): Promise<RequirementCandidate | null> => {
    return repository.updateStatus(candidateId, 'approved', timestamp ?? new Date().toISOString());
  };

  const rejectCandidate = async (candidateId: string, timestamp?: string): Promise<RequirementCandidate | null> => {
    return repository.updateStatus(candidateId, 'rejected', timestamp ?? new Date().toISOString());
  };

  const getCandidate = async (candidateId: string): Promise<RequirementCandidate | null> => {
    return repository.load(candidateId);
  };

  const listByProject = async (projectId: string): Promise<readonly RequirementCandidate[]> => {
    return repository.listByProject(projectId);
  };

  const detectIssues = async (candidateId: string): Promise<RequirementCandidate | null> => {
    const candidate = await repository.load(candidateId);
    if (!candidate) return null;
    const context = await getContext(candidate.projectId, candidateId);
    const detections = runAllDetections(candidate, context);
    let updated = candidate;
    for (const issue of detections.issues) {
      updated = (await repository.addDetection(candidateId, issue)) ?? updated;
    }
    for (const relation of detections.relations) {
      updated = (await repository.addRelation(candidateId, relation)) ?? updated;
    }
    return updated;
  };

  return Object.freeze({
    ingestRaw,
    confirmCandidate,
    approveCandidate,
    rejectCandidate,
    getCandidate,
    listByProject,
    detectIssues,
  }) satisfies RequirementDiscoveryService;
};
