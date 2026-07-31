import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { RequirementCandidate, RequirementCandidateStatus, RequirementDiscoveryType, RequirementRelation, DetectionIssue } from '../../core/architecture-intelligence/requirement-discovery/types.js';
import type { RequirementCandidateRepository } from '../../core/architecture-intelligence/requirement-discovery/service.js';

const CANDIDATES_DIR = '.orivox/architecture/requirements';

export const createFileRequirementCandidateRepository = (basePath: string): RequirementCandidateRepository => {
  const candidatesDir = path.join(basePath, CANDIDATES_DIR);

  const ensureDir = async (): Promise<void> => {
    await fs.mkdir(candidatesDir, { recursive: true });
  };

  const candidatePath = (candidateId: string): string =>
    path.join(candidatesDir, `${candidateId}.json`);

  const exists = async (candidateId: string): Promise<boolean> => {
    try {
      await fs.access(candidatePath(candidateId));
      return true;
    } catch {
      return false;
    }
  };

  const load = async (candidateId: string): Promise<RequirementCandidate | null> => {
    try {
      const data = await fs.readFile(candidatePath(candidateId), 'utf-8');
      return JSON.parse(data) as RequirementCandidate;
    } catch {
      return null;
    }
  };

  const save = async (candidate: RequirementCandidate): Promise<void> => {
    await ensureDir();
    await fs.writeFile(candidatePath(candidate.candidateId), JSON.stringify(candidate, null, 2), 'utf-8');
  };

  const listByProject = async (projectId: string): Promise<readonly RequirementCandidate[]> => {
    await ensureDir();
    const results: RequirementCandidate[] = [];
    try {
      const files = await fs.readdir(candidatesDir);
      for (const file of files) {
        if (!file.endsWith('.json')) continue;
        try {
          const data = await fs.readFile(path.join(candidatesDir, file), 'utf-8');
          const candidate = JSON.parse(data) as RequirementCandidate;
          if (candidate.projectId === projectId) {
            results.push(candidate);
          }
        } catch {
          continue;
        }
      }
    } catch {
      return Object.freeze([]);
    }
    return Object.freeze(results);
  };

  const listByType = async (projectId: string, type: RequirementDiscoveryType): Promise<readonly RequirementCandidate[]> => {
    const all = await listByProject(projectId);
    return Object.freeze(all.filter(c => c.type === type));
  };

  const updateStatus = async (candidateId: string, status: RequirementCandidateStatus, timestamp: string): Promise<RequirementCandidate | null> => {
    const existing = await load(candidateId);
    if (!existing) return null;
    const updated: RequirementCandidate = Object.freeze({
      ...existing,
      status,
      version: existing.version + 1,
      updatedAt: timestamp,
    });
    await save(updated);
    return updated;
  };

  const addRelation = async (candidateId: string, relation: RequirementRelation): Promise<RequirementCandidate | null> => {
    const existing = await load(candidateId);
    if (!existing) return null;
    const alreadyExists = existing.relations.some(
      r => r.relationType === relation.relationType && r.targetCandidateId === relation.targetCandidateId
    );
    if (alreadyExists) return existing;
    const updated: RequirementCandidate = Object.freeze({
      ...existing,
      relations: Object.freeze([...existing.relations, relation]),
      version: existing.version + 1,
      updatedAt: new Date().toISOString(),
    });
    await save(updated);
    return updated;
  };

  const addDetection = async (candidateId: string, detection: DetectionIssue): Promise<RequirementCandidate | null> => {
    const existing = await load(candidateId);
    if (!existing) return null;
    const alreadyExists = existing.detections.some(
      d => d.issueType === detection.issueType && d.description === detection.description
    );
    if (alreadyExists) return existing;
    const updated: RequirementCandidate = Object.freeze({
      ...existing,
      detections: Object.freeze([...existing.detections, detection]),
      version: existing.version + 1,
      updatedAt: new Date().toISOString(),
    });
    await save(updated);
    return updated;
  };

  const delete_ = async (candidateId: string): Promise<boolean> => {
    try {
      await fs.unlink(candidatePath(candidateId));
      return true;
    } catch {
      return false;
    }
  };

  return Object.freeze({
    exists,
    load,
    save,
    listByProject,
    listByType,
    updateStatus,
    addRelation,
    addDetection,
    delete: delete_,
  }) satisfies RequirementCandidateRepository;
};
