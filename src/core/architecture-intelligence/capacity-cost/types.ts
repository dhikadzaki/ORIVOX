export const CAPACITY_COST_SCHEMA_VERSION = '1.0';

export type TrafficProfile = Readonly<{
  peakThroughput: number;
  averageThroughput: number;
  requestPattern: RequestPattern;
  seasonalSpikes: readonly SeasonalSpike[];
  readWriteRatio: number;
}>;

export type RequestPattern = 'steady' | 'cyclic' | 'bursty' | 'random' | 'growing';

export const REQUEST_PATTERNS = Object.freeze([
  'steady', 'cyclic', 'bursty', 'random', 'growing',
] as const satisfies readonly RequestPattern[]);

export type SeasonalSpike = Readonly<{
  name: string;
  multiplier: number;
  duration: string;
  recurrence: RecurrencePattern;
}>;

export type RecurrencePattern = 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'yearly' | 'one_time';

export type ConcurrencyProfile = Readonly<{
  maxConcurrentUsers: number;
  averageConcurrentUsers: number;
  sessionDurationSeconds: number;
  thinkTimeSeconds: number;
  userGrowthRate: number;
}>;

export type DataVolumeProfile = Readonly<{
  currentSizeGb: number;
  dailyGrowthGb: number;
  projectedSizeGb: number;
  dataRetentionDays: number;
  archiveRate: number;
}>;

export type GrowthProfile = Readonly<{
  userGrowthAnnual: number;
  transactionGrowthAnnual: number;
  dataGrowthAnnual: number;
  geographicExpansion: readonly string[];
  timeframeMonths: number;
}>;

export type WorkloadModel = Readonly<{
  schemaVersion: typeof CAPACITY_COST_SCHEMA_VERSION;
  workloadId: string;
  projectId: string;
  name: string;
  trafficProfile: TrafficProfile;
  concurrencyProfile: ConcurrencyProfile;
  dataVolumeProfile: DataVolumeProfile;
  growthProfile: GrowthProfile;
  tags: readonly string[];
  version: number;
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type LatencyObjective = Readonly<{
  p50Ms: number;
  p95Ms: number;
  p99Ms: number;
  maxMs: number;
  slaTarget: number;
}>;

export type ThroughputObjective = Readonly<{
  requestsPerSecond: number;
  transactionsPerSecond: number;
  dataThroughputMbps: number;
  burstCapacity: number;
}>;

export type AvailabilityObjective = Readonly<{
  uptimePercent: number;
  allowedDowntimeMinutesPerMonth: number;
  rpoMinutes: number;
  rtoMinutes: number;
  slaTarget: number;
}>;

export type StorageModel = Readonly<{
  type: StorageType;
  capacityGb: number;
  iops: number;
  throughputMbps: number;
  replicationFactor: number;
  backupRetentionDays: number;
}>;

export type StorageType = 'block' | 'file' | 'object' | 'ephemeral' | 'archive';

export type ComputeModel = Readonly<{
  instanceType: string;
  vcpu: number;
  memoryGb: number;
  gpuCount: number;
  autoScaling: boolean;
  minInstances: number;
  maxInstances: number;
}>;

export type NetworkModel = Readonly<{
  bandwidthMbps: number;
  latencyMs: number;
  privateNetworking: boolean;
  cdnEnabled: boolean;
  trafficRouting: TrafficRoutingStrategy;
}>;

export type TrafficRoutingStrategy = 'round_robin' | 'least_connections' | 'ip_hash' | 'weighted' | 'geo_based';

export type QueueModel = Readonly<{
  queueType: QueueType;
  maxQueueDepth: number;
  messageSizeKb: number;
  throughputPerSecond: number;
  deliveryGuarantee: DeliveryGuaranteeLevel;
  retentionDays: number;
}>;

export type QueueType = 'in_memory' | 'persistent' | 'topic' | 'stream';

export type DeliveryGuaranteeLevel = 'at_most_once' | 'at_least_once' | 'exactly_once';

export type CacheModel = Readonly<{
  cacheType: CacheType;
  capacityMb: number;
  ttlSeconds: number;
  evictionPolicy: EvictionPolicy;
  hitRatio: number;
}>;

export type CacheType = 'in_memory' | 'distributed' | 'cdn' | 'database_buffer';

export type EvictionPolicy = 'lru' | 'lfu' | 'fifo' | 'ttl' | 'none';

export type CapacityAssumption = Readonly<{
  assumptionId: string;
  description: string;
  category: CapacityAssumptionCategory;
  confidence: EstimationConfidence;
  impact: string;
}>;

export type CapacityAssumptionCategory = 'growth' | 'traffic' | 'performance' | 'scalability' | 'resource';

export type EstimationConfidence = 'high' | 'medium' | 'low' | 'informed_guess';

export type CapacityEstimate = Readonly<{
  schemaVersion: typeof CAPACITY_COST_SCHEMA_VERSION;
  estimateId: string;
  projectId: string;
  workloadId: string;
  compute: ComputeModel;
  storage: StorageModel;
  network: NetworkModel;
  queue: QueueModel;
  cache: CacheModel;
  assumptions: readonly CapacityAssumption[];
  confidence: EstimationConfidence;
  bottlenecks: readonly BottleneckCandidate[];
  scalingTriggers: readonly ScalingTrigger[];
  version: number;
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type BottleneckCandidate = Readonly<{
  resourceType: BottleneckResourceType;
  description: string;
  currentUtilization: number;
  projectedUtilization: number;
  severity: BottleneckSeverity;
  recommendation: string;
}>;

export type BottleneckResourceType = 'cpu' | 'memory' | 'storage' | 'network' | 'database' | 'queue' | 'cache';

export type BottleneckSeverity = 'critical' | 'high' | 'medium' | 'low';

export type ScalingTrigger = Readonly<{
  metric: string;
  threshold: number;
  direction: CapacityScalingDirection;
  cooldownSeconds: number;
  action: string;
}>;

export type CapacityScalingDirection = 'scale_up' | 'scale_down' | 'scale_out' | 'scale_in';

export type CostComponent = Readonly<{
  name: string;
  category: CostCategory;
  unit: string;
  quantity: number;
  unitPrice: number;
  total: number;
  currency: string;
  period: CostPeriod;
}>;

export type CostCategory =
  | 'compute' | 'storage' | 'network' | 'database' | 'cache'
  | 'licensing' | 'support' | 'personnel' | 'training'
  | 'tools' | 'infrastructure' | 'migration' | 'operational';

export type CostPeriod = 'monthly' | 'annual' | 'once';

export type CostRange = Readonly<{
  low: number;
  medium: number;
  high: number;
  confidence: EstimationConfidence;
  currency: string;
}>;

export type CostSensitivity = Readonly<{
  parameter: string;
  impact: CostImpactLevel;
  variation: number;
  costDelta: number;
}>;

export type CostImpactLevel = 'high' | 'medium' | 'low' | 'negligible';

export type CostAssumption = Readonly<{
  assumptionId: string;
  description: string;
  category: CostAssumptionCategory;
  confidence: EstimationConfidence;
  impact: string;
}>;

export type CostAssumptionCategory = 'pricing' | 'usage' | 'discount' | 'currency' | 'term';

export type CostEstimate = Readonly<{
  schemaVersion: typeof CAPACITY_COST_SCHEMA_VERSION;
  costEstimateId: string;
  projectId: string;
  workloadId: string;
  components: readonly CostComponent[];
  totalMonthly: CostRange;
  totalAnnual: CostRange;
  sensitivityAnalysis: readonly CostSensitivity[];
  assumptions: readonly CostAssumption[];
  version: number;
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

const sanitizeSegment = (value: string): string => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '.').replace(/^\.+|\.+$/gu, '');
  return normalized.length > 0 ? normalized : 'ref';
};

export const deterministicWorkloadId = (projectId: string, name: string): string =>
  `cap.workload.${sanitizeSegment(projectId)}.${sanitizeSegment(name)}`;

export const deterministicCapacityEstimateId = (projectId: string, index: number): string =>
  `cap.estimate.${sanitizeSegment(projectId)}.${index.toString().padStart(3, '0')}`;

export const deterministicCostEstimateId = (projectId: string, index: number): string =>
  `cap.cost.${sanitizeSegment(projectId)}.${index.toString().padStart(3, '0')}`;

export const deterministicCapacityAssumptionId = (projectId: string, index: number): string =>
  `cap.assumption.${sanitizeSegment(projectId)}.${index.toString().padStart(3, '0')}`;

export const deterministicCostAssumptionId = (projectId: string, index: number): string =>
  `cap.costassumption.${sanitizeSegment(projectId)}.${index.toString().padStart(3, '0')}`;
