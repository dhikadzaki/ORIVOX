import { ArchitectureConstraints } from '../validators/constraint-validator.js';

export interface RuleMatch {
  ruleId: string;
  description: string;
  recommendedStyleId: string;
  score: number;
  reason: string;
}

export interface RuleEngine {
  evaluate(constraints: ArchitectureConstraints): RuleMatch[];
  getRuleCount(): number;
}

export interface DimensionScore {
  name: string;
  score: number;
}

export interface StyleScore {
  styleId: string;
  dimensions: DimensionScore[];
  overall: number;
}

export interface RecommendationResult {
  recommendedStyleId: string;
  alternativeStyleIds: string[];
  confidence: number;
  scores: StyleScore[];
  ruleMatches: RuleMatch[];
  reasoning: string;
  tradeoffs: string[];
}

export interface RecommendationRequest {
  constraints: ArchitectureConstraints;
  goal?: string;
}
