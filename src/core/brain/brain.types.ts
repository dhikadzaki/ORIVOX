export type BrainState =
  | 'Idle'
  | 'Understanding'
  | 'Retrieving'
  | 'Reasoning'
  | 'Validating'
  | 'Deciding'
  | 'Responding'
  | 'Finished';

export interface BrainRequest {
  id: string;
  request: string;
  projectContext?: Record<string, unknown>;
}

export interface BrainResult {
  requestId: string;
  state: BrainState;
  plan: Plan;
  conclusions: Conclusion[];
  issues: ValidationIssue[];
  decision: DecisionOutput;
  response: string;
}

export interface MemoryEntry {
  id: string;
  category: MemoryCategory;
  content: string;
  tags: string[];
  createdAt: string;
}

export type MemoryCategory =
  | 'architecture'
  | 'technology'
  | 'domain'
  | 'project'
  | 'history'
  | 'decision';

export interface MemoryQuery {
  category?: MemoryCategory;
  tags?: string[];
  keywords?: string[];
  limit?: number;
}

export interface ContextItem {
  key: string;
  value: unknown;
}

export interface AttentionPriority {
  dimension: string;
  weight: number;
}

export interface Conclusion {
  id: string;
  source: string;
  content: string;
  confidence: number;
}

export interface ValidationIssue {
  severity: 'error' | 'warning' | 'info';
  code: string;
  message: string;
}

export interface PlanStage {
  module: string;
  action: string;
}

export interface Plan {
  stages: PlanStage[];
  currentStageIndex: number;
}

export interface DecisionOutput {
  selected: string;
  reason: string;
  confidence: number;
}

export interface LearningCandidate {
  id: string;
  category: MemoryCategory;
  content: string;
  tags: string[];
}

export interface LearningResult {
  approved: boolean;
  storedInMemory: boolean;
  reason: string;
}
