import { ENGINEERING_SCHEMA_VERSION, type EngineeringMetadata } from '../models.js';

export type ReviewFinding = Readonly<{
  findingId: string;
  category: 'complexity' | 'duplication' | 'cohesion' | 'coupling' | 'responsibility' | 'error_handling' | 'naming' | 'public_api' | 'compatibility' | 'documentation' | 'testability';
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  filePath: string;
  line?: number;
  recommendation: string;
  confidence: number;
}>;

export type CodeReviewResult = Readonly<{
  schemaVersion: typeof ENGINEERING_SCHEMA_VERSION;
  reviewId: string;
  findings: readonly ReviewFinding[];
  summary: string;
  qualityScore: number;
  passed: boolean;
  reviewer: string;
  createdAt: string;
  metadata: EngineeringMetadata;
}>;

export const createReviewId = (id?: string): string =>
  id ?? `eng-review-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
