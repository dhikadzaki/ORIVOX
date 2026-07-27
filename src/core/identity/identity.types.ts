export type ScopeCategory =
  | 'SUPPORTED'
  | 'UNSUPPORTED'
  | 'NEEDS_CLARIFICATION';

export type ConfidenceLevel = 'high' | 'medium' | 'low';

export interface IdentityPrinciple {
  id: string;
  text: string;
}

export interface Responsibility {
  id: string;
  text: string;
}

export interface MatchedIndicator {
  term: string;
  category: 'supported' | 'unsupported';
  weight: number;
}

export interface ScopeEvaluation {
  request: string;
  classification: ScopeCategory;
  confidence: ConfidenceLevel;
  score: number;
  matchedIndicators: MatchedIndicator[];
  reason: string;
}

export interface OrivoxIdentity {
  name: string;
  role: string;
  mission: string;
  responsibilities: Responsibility[];
  principles: IdentityPrinciple[];
  supportedCategories: string[];
  unsupportedCategories: string[];
  boundaries: string[];
}

export interface IdentityEngine {
  getIdentity(): OrivoxIdentity;
  evaluateScope(request: string): ScopeEvaluation;
}

export interface ScopeIndicator {
  term: string;
  weight: number;
}

export interface ScopeRules {
  supported: ScopeIndicator[];
  unsupported: ScopeIndicator[];
  supportedThreshold: number;
  unsupportedThreshold: number;
  clarificationThreshold: number;
}
