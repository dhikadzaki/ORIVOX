import type { WorkloadModel, CapacityEstimate, CostEstimate } from './types.js';
import { CAPACITY_COST_SCHEMA_VERSION, deterministicWorkloadId, deterministicCapacityEstimateId, deterministicCostEstimateId } from './types.js';
import type { TrafficProfile, ConcurrencyProfile, DataVolumeProfile, GrowthProfile } from './types.js';
import type { ComputeModel, StorageModel, NetworkModel, QueueModel, CacheModel } from './types.js';
import type { CapacityAssumption, EstimationConfidence, BottleneckCandidate, ScalingTrigger } from './types.js';
import type { CostComponent, CostRange, CostSensitivity, CostAssumption } from './types.js';

export interface CapacityCostRepository {
  saveWorkload(workload: WorkloadModel): Promise<void>;
  loadWorkload(workloadId: string): Promise<WorkloadModel | null>;
  listWorkloads(projectId: string): Promise<readonly WorkloadModel[]>;
  saveCapacityEstimate(estimate: CapacityEstimate): Promise<void>;
  loadCapacityEstimate(estimateId: string): Promise<CapacityEstimate | null>;
  listCapacityEstimates(projectId: string): Promise<readonly CapacityEstimate[]>;
  saveCostEstimate(estimate: CostEstimate): Promise<void>;
  loadCostEstimate(costEstimateId: string): Promise<CostEstimate | null>;
  listCostEstimates(projectId: string): Promise<readonly CostEstimate[]>;
}

export type CreateWorkloadInput = Readonly<{
  projectId: string;
  name: string;
  trafficProfile: TrafficProfile;
  concurrencyProfile: ConcurrencyProfile;
  dataVolumeProfile: DataVolumeProfile;
  growthProfile: GrowthProfile;
  tags?: readonly string[];
  timestamp?: string;
}>;

export type CreateCapacityEstimateInput = Readonly<{
  projectId: string;
  workloadId: string;
  compute: ComputeModel;
  storage: StorageModel;
  network: NetworkModel;
  queue: QueueModel;
  cache: CacheModel;
  assumptions?: readonly CapacityAssumption[];
  confidence?: EstimationConfidence;
  bottlenecks?: readonly BottleneckCandidate[];
  scalingTriggers?: readonly ScalingTrigger[];
  timestamp?: string;
}>;

export type CreateCostEstimateInput = Readonly<{
  projectId: string;
  workloadId: string;
  components: readonly CostComponent[];
  totalMonthly: CostRange;
  totalAnnual: CostRange;
  sensitivityAnalysis?: readonly CostSensitivity[];
  assumptions?: readonly CostAssumption[];
  timestamp?: string;
}>;

export interface CapacityCostService {
  createWorkload(input: CreateWorkloadInput): Promise<WorkloadModel>;
  estimateCapacity(input: CreateCapacityEstimateInput): Promise<CapacityEstimate>;
  estimateCost(input: CreateCostEstimateInput): Promise<CostEstimate>;
  listWorkloads(projectId: string): Promise<readonly WorkloadModel[]>;
  listCapacityEstimates(projectId: string): Promise<readonly CapacityEstimate[]>;
  listCostEstimates(projectId: string): Promise<readonly CostEstimate[]>;
}

export const createCapacityCostService = (
  repo: CapacityCostRepository,
): CapacityCostService => {
  const createWorkload = async (input: CreateWorkloadInput): Promise<WorkloadModel> => {
    const timestamp = input.timestamp ?? new Date().toISOString();
    const workloadId = deterministicWorkloadId(input.projectId, input.name);
    const workload: WorkloadModel = Object.freeze({
      schemaVersion: CAPACITY_COST_SCHEMA_VERSION,
      workloadId,
      projectId: input.projectId,
      name: input.name.trim(),
      trafficProfile: Object.freeze({ ...input.trafficProfile, seasonalSpikes: Object.freeze(input.trafficProfile.seasonalSpikes.map(s => Object.freeze({ ...s }))) }),
      concurrencyProfile: Object.freeze({ ...input.concurrencyProfile }),
      dataVolumeProfile: Object.freeze({ ...input.dataVolumeProfile }),
      growthProfile: Object.freeze({ ...input.growthProfile, geographicExpansion: Object.freeze([...input.growthProfile.geographicExpansion]) }),
      tags: input.tags ? Object.freeze([...input.tags]) : Object.freeze([]),
      version: 1,
      createdAt: timestamp,
      updatedAt: timestamp,
      metadata: Object.freeze({}),
    });
    await repo.saveWorkload(workload);
    return workload;
  };

  const estimateCapacity = async (input: CreateCapacityEstimateInput): Promise<CapacityEstimate> => {
    const timestamp = input.timestamp ?? new Date().toISOString();
    const all = await repo.listCapacityEstimates(input.projectId);
    const estimateId = deterministicCapacityEstimateId(input.projectId, all.length + 1);
    const estimate: CapacityEstimate = Object.freeze({
      schemaVersion: CAPACITY_COST_SCHEMA_VERSION,
      estimateId,
      projectId: input.projectId,
      workloadId: input.workloadId,
      compute: Object.freeze({ ...input.compute }),
      storage: Object.freeze({ ...input.storage }),
      network: Object.freeze({ ...input.network }),
      queue: Object.freeze({ ...input.queue }),
      cache: Object.freeze({ ...input.cache }),
      assumptions: input.assumptions ? Object.freeze(input.assumptions.map(a => Object.freeze({ ...a }))) : Object.freeze([]),
      confidence: input.confidence ?? 'medium',
      bottlenecks: input.bottlenecks ? Object.freeze(input.bottlenecks.map(b => Object.freeze({ ...b }))) : Object.freeze([]),
      scalingTriggers: input.scalingTriggers ? Object.freeze(input.scalingTriggers.map(t => Object.freeze({ ...t }))) : Object.freeze([]),
      version: 1,
      createdAt: timestamp,
      updatedAt: timestamp,
      metadata: Object.freeze({}),
    });
    await repo.saveCapacityEstimate(estimate);
    return estimate;
  };

  const estimateCost = async (input: CreateCostEstimateInput): Promise<CostEstimate> => {
    const timestamp = input.timestamp ?? new Date().toISOString();
    const all = await repo.listCostEstimates(input.projectId);
    const costEstimateId = deterministicCostEstimateId(input.projectId, all.length + 1);
    const costEstimate: CostEstimate = Object.freeze({
      schemaVersion: CAPACITY_COST_SCHEMA_VERSION,
      costEstimateId,
      projectId: input.projectId,
      workloadId: input.workloadId,
      components: Object.freeze(input.components.map(c => Object.freeze({ ...c }))),
      totalMonthly: Object.freeze({ ...input.totalMonthly }),
      totalAnnual: Object.freeze({ ...input.totalAnnual }),
      sensitivityAnalysis: input.sensitivityAnalysis ? Object.freeze(input.sensitivityAnalysis.map(s => Object.freeze({ ...s }))) : Object.freeze([]),
      assumptions: input.assumptions ? Object.freeze(input.assumptions.map(a => Object.freeze({ ...a }))) : Object.freeze([]),
      version: 1,
      createdAt: timestamp,
      updatedAt: timestamp,
      metadata: Object.freeze({}),
    });
    await repo.saveCostEstimate(costEstimate);
    return costEstimate;
  };

  const listWorkloads = async (projectId: string): Promise<readonly WorkloadModel[]> =>
    repo.listWorkloads(projectId);

  const listCapacityEstimates = async (projectId: string): Promise<readonly CapacityEstimate[]> =>
    repo.listCapacityEstimates(projectId);

  const listCostEstimates = async (projectId: string): Promise<readonly CostEstimate[]> =>
    repo.listCostEstimates(projectId);

  return Object.freeze({ createWorkload, estimateCapacity, estimateCost, listWorkloads, listCapacityEstimates, listCostEstimates }) satisfies CapacityCostService;
};
