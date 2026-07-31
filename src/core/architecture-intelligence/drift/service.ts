import type { ArchitectureBaseline, ObservedArchitectureSnapshot, Drift, DriftType, DriftSeverity } from './types.js';
import { DRIFT_SCHEMA_VERSION, deterministicBaselineId, deterministicDriftId } from './types.js';

export interface DriftRepository {
  saveBaseline(baseline: ArchitectureBaseline): Promise<void>;
  loadBaseline(baselineId: string): Promise<ArchitectureBaseline | null>;
  listBaselines(projectId: string): Promise<readonly ArchitectureBaseline[]>;
  saveSnapshot(snapshot: ObservedArchitectureSnapshot): Promise<void>;
  loadSnapshot(snapshotId: string): Promise<ObservedArchitectureSnapshot | null>;
  listSnapshots(projectId: string): Promise<readonly ObservedArchitectureSnapshot[]>;
  saveDrift(drift: Drift): Promise<void>;
  loadDrift(driftId: string): Promise<Drift | null>;
  listDrifts(projectId: string): Promise<readonly Drift[]>;
}

export type CreateBaselineInput = Readonly<{
  projectId: string;
  snapshot: string;
  version?: number;
  timestamp?: string;
}>;

export type RecordDriftInput = Readonly<{
  projectId: string;
  type: DriftType;
  severity: DriftSeverity;
  evidence: string;
  source: string;
  target: string;
  timestamp?: string;
}>;

export interface DriftDetectionService {
  createBaseline(input: CreateBaselineInput): Promise<ArchitectureBaseline>;
  recordDrift(input: RecordDriftInput): Promise<Drift>;
  resolveDrift(driftId: string, resolution: string): Promise<Drift>;
  listDrifts(projectId: string): Promise<readonly Drift[]>;
  listBaselines(projectId: string): Promise<readonly ArchitectureBaseline[]>;
}

export const createDriftDetectionService = (
  repo: DriftRepository,
): DriftDetectionService => {
  const createBaseline = async (input: CreateBaselineInput): Promise<ArchitectureBaseline> => {
    const timestamp = input.timestamp ?? new Date().toISOString();
    const version = input.version ?? 1;
    const baselineId = deterministicBaselineId(input.projectId, version);
    const baseline: ArchitectureBaseline = Object.freeze({
      schemaVersion: DRIFT_SCHEMA_VERSION,
      baselineId,
      projectId: input.projectId,
      snapshot: input.snapshot.trim(),
      version,
      approvedAt: timestamp,
      createdAt: timestamp,
      metadata: Object.freeze({}),
    });
    await repo.saveBaseline(baseline);
    return baseline;
  };

  const recordDrift = async (input: RecordDriftInput): Promise<Drift> => {
    const timestamp = input.timestamp ?? new Date().toISOString();
    const existing = await repo.listDrifts(input.projectId);
    const driftId = deterministicDriftId(input.projectId, existing.length + 1);
    const drift: Drift = Object.freeze({
      schemaVersion: DRIFT_SCHEMA_VERSION,
      driftId,
      type: input.type,
      severity: input.severity,
      evidence: input.evidence.trim(),
      status: 'detected',
      source: input.source.trim(),
      target: input.target.trim(),
      detectedAt: timestamp,
      metadata: Object.freeze({}),
    });
    await repo.saveDrift(drift);
    return drift;
  };

  const resolveDrift = async (driftId: string, resolution: string): Promise<Drift> => {
    const existing = await repo.loadDrift(driftId);
    if (!existing) throw new Error(`Drift not found: ${driftId}`);
    const updated: Drift = Object.freeze({
      ...existing,
      status: 'resolved',
      resolvedAt: new Date().toISOString(),
      metadata: Object.freeze({ ...existing.metadata, resolution }),
    });
    await repo.saveDrift(updated);
    return updated;
  };

  const listDrifts = async (projectId: string): Promise<readonly Drift[]> => {
    return repo.listDrifts(projectId);
  };

  const listBaselines = async (projectId: string): Promise<readonly ArchitectureBaseline[]> => {
    return repo.listBaselines(projectId);
  };

  return Object.freeze({ createBaseline, recordDrift, resolveDrift, listDrifts, listBaselines }) satisfies DriftDetectionService;
};
