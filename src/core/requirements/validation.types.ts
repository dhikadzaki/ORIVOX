import type { RequirementsAnalysis } from './requirements.types.js';

// ─── Severity ─────────────────────────────────────

export type ValidationSeverity = 'INFO' | 'WARNING' | 'ERROR' | 'CRITICAL';

export const SEVERITY_ORDER: Record<ValidationSeverity, number> = {
  INFO: 0,
  WARNING: 1,
  ERROR: 2,
  CRITICAL: 3,
};

// ─── Validation Code ──────────────────────────────

export type ValidationCode =
  | 'MISSING_GOAL'
  | 'MISSING_ACTORS'
  | 'MISSING_FUNCTIONAL_REQUIREMENTS'
  | 'DUPLICATE_ACTOR'
  | 'DUPLICATE_ENTITY'
  | 'DUPLICATE_REQUIREMENT'
  | 'DUPLICATE_CLARIFICATION_QUESTION'
  | 'UNKNOWN_REFERENCE'
  | 'CIRCULAR_REFERENCE'
  | 'BROKEN_RELATIONSHIP'
  | 'INVALID_CONFIDENCE'
  | 'INVALID_PROVENANCE'
  | 'CONFLICTING_RULES'
  | 'EMPTY_REQUIREMENT_TEXT'
  | 'REQUIREMENT_WITHOUT_ACTOR'
  | 'ORPHAN_OBJECT'
  | 'INVALID_SCHEMA_VERSION'
  | 'MISSING_TIMESTAMP'
  | 'INVALID_METADATA';

// ─── Validation Category ──────────────────────────

export type ValidationCategory =
  | 'schema'
  | 'reference'
  | 'relationship'
  | 'business_rule'
  | 'entity'
  | 'requirement'
  | 'actor'
  | 'stakeholder'
  | 'constraint'
  | 'technology'
  | 'quality_attribute'
  | 'clarification'
  | 'confidence'
  | 'provenance'
  | 'metadata';

// ─── Validation Issue ─────────────────────────────

export interface ValidationIssue {
  code: ValidationCode;
  severity: ValidationSeverity;
  category: ValidationCategory;
  message: string;
  path: string;
  itemId?: string;
}

// ─── Validation Result ────────────────────────────

export interface ValidationResult {
  valid: boolean;
  issues: ValidationIssue[];
}

// ─── Validation Summary ───────────────────────────

export interface ValidationSummary {
  total: number;
  critical: number;
  errors: number;
  warnings: number;
  infos: number;
}

// ─── Validation Metrics ───────────────────────────

export interface ValidationMetrics {
  ruleCount: number;
  executedRules: number;
  durationMs: number;
  validatedObjects: number;
}

// ─── Validation Report ────────────────────────────

export interface ValidationReport {
  status: 'PASS' | 'FAIL';
  summary: ValidationSummary;
  issues: ValidationIssue[];
  metrics: ValidationMetrics;
}

// ─── Validation Config ────────────────────────────

export interface ValidationConfig {
  enableWarnings?: boolean;
  enableInfos?: boolean;
  stopOnCritical?: boolean;
  stopOnError?: boolean;
  maxIssues?: number;
}

export const DEFAULT_VALIDATION_CONFIG: ValidationConfig = {
  enableWarnings: true,
  enableInfos: true,
  stopOnCritical: false,
  stopOnError: false,
  maxIssues: 100,
};

// ─── Validation Rule ──────────────────────────────

export interface ValidationRule {
  id: string;
  category: ValidationCategory;
  evaluate(analysis: RequirementsAnalysis, context: ValidationContext): ValidationIssue[];
}

// ─── Validation Context ──────────────────────────

export interface ValidationContext {
  config: ValidationConfig;
  seenIds: Set<string>;
}

// ─── Validation Registry ─────────────────────────

export class ValidationRegistry {
  private rules: ValidationRule[] = [];

  register(rule: ValidationRule): void {
    if (this.rules.some((r) => r.id === rule.id)) {
      throw new Error(`Validation rule '${rule.id}' is already registered`);
    }
    this.rules.push(rule);
  }

  getAll(): readonly ValidationRule[] {
    return this.rules;
  }

  getByCategory(category: ValidationCategory): ValidationRule[] {
    return this.rules.filter((r) => r.category === category);
  }

  count(): number {
    return this.rules.length;
  }
}

// ─── Helper ──────────────────────────────────────

export const buildValidationSummary = (issues: ValidationIssue[]): ValidationSummary => {
  const summary: ValidationSummary = { total: 0, critical: 0, errors: 0, warnings: 0, infos: 0 };
  for (const issue of issues) {
    summary.total += 1;
    if (issue.severity === 'CRITICAL') summary.critical += 1;
    else if (issue.severity === 'ERROR') summary.errors += 1;
    else if (issue.severity === 'WARNING') summary.warnings += 1;
    else if (issue.severity === 'INFO') summary.infos += 1;
  }
  return summary;
};
