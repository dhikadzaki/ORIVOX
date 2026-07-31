import type { RequirementsAnalysis } from './requirements.types.js';
import type {
  ValidationConfig,
  ValidationContext,
  ValidationIssue,
  ValidationReport,
  ValidationRule,
} from './validation.types.js';
import {
  DEFAULT_VALIDATION_CONFIG,
  ValidationRegistry,
  buildValidationSummary,
} from './validation.types.js';

// ─── Validation Context ───────────────────────────

const createContext = (config: ValidationConfig): ValidationContext => ({
  config: { ...DEFAULT_VALIDATION_CONFIG, ...config },
  seenIds: new Set(),
});

// ─── Build Issue Helper ──────────────────────────

const issue = (
  code: ValidationIssue['code'],
  severity: ValidationIssue['severity'],
  category: ValidationIssue['category'],
  message: string,
  path: string,
  itemId?: string
): ValidationIssue => ({ code, severity, category, message, path, ...(itemId ? { itemId } : {}) });

// ─── Schema Rules ────────────────────────────────

const schemaRule: ValidationRule = {
  id: 'schema-version',
  category: 'schema',
  evaluate: (a) => {
    const issues: ValidationIssue[] = [];
    const rec = a as unknown as Record<string, unknown>;
    if (typeof rec.schemaVersion !== 'number' || rec.schemaVersion !== 1) {
      issues.push(issue('INVALID_SCHEMA_VERSION', 'ERROR', 'schema', 'Requirements analysis must use schema version 1', '$.schemaVersion'));
    }
    return issues;
  },
};

const metadataRule: ValidationRule = {
  id: 'metadata-timestamps',
  category: 'metadata',
  evaluate: (a) => {
    const issues: ValidationIssue[] = [];
    const isIso = (s: string) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(s);
    if (!a.createdAt || !isIso(a.createdAt)) {
      issues.push(issue('MISSING_TIMESTAMP', 'ERROR', 'metadata', 'createdAt must be a valid ISO timestamp', '$.createdAt'));
    }
    if (!a.updatedAt || !isIso(a.updatedAt)) {
      issues.push(issue('MISSING_TIMESTAMP', 'ERROR', 'metadata', 'updatedAt must be a valid ISO timestamp', '$.updatedAt'));
    }
    return issues;
  },
};

// ─── Reference Rules ──────────────────────────────

const collectIds = (a: RequirementsAnalysis): Map<string, string> => {
  const ids = new Map<string, string>();
  const add = (items: ReadonlyArray<{ id: string }>, prefix: string) => {
    for (const item of items) ids.set(item.id, prefix);
  };
  if (a.projectGoal) ids.set(a.projectGoal.id, 'goal');
  if (a.problemStatement) ids.set(a.problemStatement.id, 'problem');
  add(a.actors, 'actor');
  add(a.stakeholders, 'stakeholder');
  add(a.functionalRequirements, 'functional-requirement');
  add(a.nonFunctionalRequirements, 'non-functional-requirement');
  add(a.businessRules, 'business-rule');
  add(a.constraints, 'constraint');
  add(a.assumptions, 'assumption');
  add(a.entities, 'entity');
  add(a.boundedContexts, 'bounded-context');
  add(a.domainEvents, 'domain-event');
  add(a.risks, 'risk');
  add(a.ambiguities, 'ambiguity');
  add(a.clarificationQuestions, 'clarification');
  return ids;
};

const referenceRule: ValidationRule = {
  id: 'reference-ids',
  category: 'reference',
  evaluate: (a) => {
    const issues: ValidationIssue[] = [];
    const ids = collectIds(a);

    const checkRefs = (items: ReadonlyArray<{ actorRefs?: string[]; entityRefs?: string[] }>, label: string) => {
      for (const item of items) {
        for (const ref of item.actorRefs ?? []) {
          if (!ids.has(ref)) {
            issues.push(issue('UNKNOWN_REFERENCE', 'ERROR', 'reference', `Actor reference '${ref}' not found`, `${label}`, ref));
          }
        }
        for (const ref of item.entityRefs ?? []) {
          if (!ids.has(ref)) {
            issues.push(issue('UNKNOWN_REFERENCE', 'ERROR', 'reference', `Entity reference '${ref}' not found`, `${label}`, ref));
          }
        }
      }
    };

    checkRefs(a.functionalRequirements, '$.functionalRequirements');
    checkRefs(a.nonFunctionalRequirements, '$.nonFunctionalRequirements');

    // Duplicate IDs
    const seen = new Set<string>();
    for (const [id, source] of ids) {
      if (seen.has(id)) {
        issues.push(issue('UNKNOWN_REFERENCE', 'ERROR', 'reference', `Duplicate ID '${id}' across ${source}`, `$.${source}`, id));
      }
      seen.add(id);
    }

    return issues;
  },
};

// ─── Entity Duplicate Rules ───────────────────────

const duplicateCheck = (items: ReadonlyArray<{ id: string; value: string }>, label: string): ValidationIssue[] => {
  const issues: ValidationIssue[] = [];
  const values = new Map<string, string[]>();
  for (const item of items) {
    const key = item.value.toLowerCase().trim();
    const existing = values.get(key);
    if (existing) {
      existing.push(item.id);
      issues.push(issue('DUPLICATE_ACTOR', 'WARNING', label === 'actor' ? 'actor' : 'entity', `Duplicate ${label}: '${item.value}'`, `$.${label}s`, item.id));
    } else {
      values.set(key, [item.id]);
    }
  }
  return issues;
};

const duplicateActorsRule: ValidationRule = {
  id: 'duplicate-actors',
  category: 'actor',
  evaluate: (a) => duplicateCheck(a.actors, 'actor'),
};

const duplicateEntitiesRule: ValidationRule = {
  id: 'duplicate-entities',
  category: 'entity',
  evaluate: (a) => duplicateCheck(a.entities, 'entity'),
};

const duplicateRequirementsRule: ValidationRule = {
  id: 'duplicate-requirements',
  category: 'requirement',
  evaluate: (a) => {
    const issues: ValidationIssue[] = [];
    const allReqs = [...a.functionalRequirements, ...a.nonFunctionalRequirements];
    const values = new Map<string, string[]>();
    for (const req of allReqs) {
      const key = req.value.toLowerCase().trim();
      const existing = values.get(key);
      if (existing) {
        existing.push(req.id);
        issues.push(issue('DUPLICATE_REQUIREMENT', 'WARNING', 'requirement', `Duplicate requirement: '${req.value}'`, '$.functionalRequirements', req.id));
      } else {
        values.set(key, [req.id]);
      }
    }
    return issues;
  },
};

const duplicateClarificationRule: ValidationRule = {
  id: 'duplicate-clarification',
  category: 'clarification',
  evaluate: (a) => {
    const issues: ValidationIssue[] = [];
    const values = new Map<string, string[]>();
    for (const q of a.clarificationQuestions) {
      const key = q.value.toLowerCase().trim();
      const existing = values.get(key);
      if (existing) {
        existing.push(q.id);
        issues.push(issue('DUPLICATE_CLARIFICATION_QUESTION', 'WARNING', 'clarification', `Duplicate clarification question: '${q.value}'`, '$.clarificationQuestions', q.id));
      } else {
        values.set(key, [q.id]);
      }
    }
    return issues;
  },
};

// ─── Missing Info Rules ───────────────────────────

const missingGoalRule: ValidationRule = {
  id: 'missing-goal',
  category: 'requirement',
  evaluate: (a) => {
    if (!a.projectGoal) return [issue('MISSING_GOAL', 'ERROR', 'requirement', 'No project goal was found', '$.projectGoal')];
    return [];
  },
};

const missingActorsRule: ValidationRule = {
  id: 'missing-actors',
  category: 'actor',
  evaluate: (a) => {
    if (a.actors.length === 0) return [issue('MISSING_ACTORS', 'WARNING', 'actor', 'No actors were defined', '$.actors')];
    return [];
  },
};

const missingFunctionalRequirementsRule: ValidationRule = {
  id: 'missing-functional-reqs',
  category: 'requirement',
  evaluate: (a) => {
    if (a.functionalRequirements.length === 0) {
      return [issue('MISSING_FUNCTIONAL_REQUIREMENTS', 'WARNING', 'requirement', 'No functional requirements were defined', '$.functionalRequirements')];
    }
    return [];
  },
};

// ─── Empty Text Rule ─────────────────────────────

const emptyTextRule: ValidationRule = {
  id: 'empty-requirement-text',
  category: 'requirement',
  evaluate: (a) => {
    const issues: ValidationIssue[] = [];
    const allReqs = [...a.functionalRequirements, ...a.nonFunctionalRequirements];
    for (const req of allReqs) {
      if (!req.value || req.value.trim().length === 0) {
        issues.push(issue('EMPTY_REQUIREMENT_TEXT', 'ERROR', 'requirement', 'Requirement has empty text', `$.functionalRequirements`, req.id));
      }
    }
    return issues;
  },
};

// ─── Requirement Without Actor ────────────────────

const reqWithoutActorRule: ValidationRule = {
  id: 'requirement-without-actor',
  category: 'requirement',
  evaluate: (a) => {
    const issues: ValidationIssue[] = [];
    if (a.actors.length === 0) return [];
    for (const req of a.functionalRequirements) {
      if (!req.actorRefs || req.actorRefs.length === 0) {
        issues.push(issue('REQUIREMENT_WITHOUT_ACTOR', 'WARNING', 'requirement', `Requirement '${req.value}' has no actor reference`, '$.functionalRequirements', req.id));
      }
    }
    return issues;
  },
};

// ─── Confidence Validation ────────────────────────

const confidenceRule: ValidationRule = {
  id: 'confidence-range',
  category: 'confidence',
  evaluate: (a) => {
    const issues: ValidationIssue[] = [];
    const check = (item: { id: string; value: string; confidence: number }, path: string) => {
      if (typeof item.confidence !== 'number' || item.confidence < 0 || item.confidence > 1) {
        issues.push(issue('INVALID_CONFIDENCE', 'ERROR', 'confidence', `Invalid confidence for '${item.value}'`, path, item.id));
      }
    };
    const checkItems = (items: ReadonlyArray<{ id: string; value: string; confidence: number }>, path: string) => {
      for (const item of items) check(item, path);
    };
    if (a.projectGoal) check(a.projectGoal, '$.projectGoal');
    if (a.problemStatement) check(a.problemStatement, '$.problemStatement');
    checkItems(a.actors, '$.actors');
    checkItems(a.stakeholders, '$.stakeholders');
    checkItems(a.functionalRequirements, '$.functionalRequirements');
    checkItems(a.nonFunctionalRequirements, '$.nonFunctionalRequirements');
    checkItems(a.constraints, '$.constraints');
    checkItems(a.entities, '$.entities');
    checkItems(a.risks, '$.risks');
    checkItems(a.clarificationQuestions, '$.clarificationQuestions');
    return issues;
  },
};

// ─── Provenance Validation ────────────────────────

const provenanceRule: ValidationRule = {
  id: 'provenance-check',
  category: 'provenance',
  evaluate: (a) => {
    const issues: ValidationIssue[] = [];
    const check = (item: { id: string; value: string; provenance: { kind: string } }, path: string) => {
      const kind = item.provenance.kind;
      if (!['USER_EXPLICIT', 'DETERMINISTIC_INFERENCE', 'AI_SUGGESTION'].includes(kind)) {
        issues.push(issue('INVALID_PROVENANCE', 'ERROR', 'provenance', `Invalid provenance kind '${kind}' for '${item.value}'`, path, item.id));
      }
    };
    const checkItems = (items: ReadonlyArray<{ id: string; value: string; provenance: { kind: string } }>, path: string) => {
      for (const item of items) check(item, path);
    };
    if (a.projectGoal) check(a.projectGoal, '$.projectGoal');
    if (a.problemStatement) check(a.problemStatement, '$.problemStatement');
    checkItems(a.actors, '$.actors');
    checkItems(a.functionalRequirements, '$.functionalRequirements');
    checkItems(a.nonFunctionalRequirements, '$.nonFunctionalRequirements');
    checkItems(a.constraints, '$.constraints');
    checkItems(a.entities, '$.entities');
    checkItems(a.risks, '$.risks');
    return issues;
  },
};

// ─── Conflicting Business Rules ──────────────────

const conflictingRulesRule: ValidationRule = {
  id: 'conflicting-business-rules',
  category: 'business_rule',
  evaluate: (a) => {
    const issues: ValidationIssue[] = [];
    const rules = a.businessRules;
    for (let i = 0; i < rules.length; i += 1) {
      for (let j = i + 1; j < rules.length; j += 1) {
        const valI = rules[i].value.toLowerCase();
        const valJ = rules[j].value.toLowerCase();
        if ((valI.includes('only') || valI.includes('hanya')) && (valJ.includes('anyone') || valJ.includes('public') || valJ.includes('semua') || valJ.includes('publik'))) {
          issues.push(issue('CONFLICTING_RULES', 'CRITICAL', 'business_rule', `Business rule '${rules[i].value}' may conflict with '${rules[j].value}'`, '$.businessRules', rules[i].id));
        }
      }
    }
    return issues;
  },
};

// ─── Registry ─────────────────────────────────────

const createDefaultRegistry = (): ValidationRegistry => {
  const registry = new ValidationRegistry();
  registry.register(schemaRule);
  registry.register(metadataRule);
  registry.register(referenceRule);
  registry.register(duplicateActorsRule);
  registry.register(duplicateEntitiesRule);
  registry.register(duplicateRequirementsRule);
  registry.register(duplicateClarificationRule);
  registry.register(missingGoalRule);
  registry.register(missingActorsRule);
  registry.register(missingFunctionalRequirementsRule);
  registry.register(emptyTextRule);
  registry.register(reqWithoutActorRule);
  registry.register(confidenceRule);
  registry.register(provenanceRule);
  registry.register(conflictingRulesRule);
  return registry;
};

// ─── Filter by Config ─────────────────────────────

const filterIssues = (issues: ValidationIssue[], config: ValidationConfig): ValidationIssue[] => {
  return issues.filter((i) => {
    if (i.severity === 'INFO' && !config.enableInfos) return false;
    if (i.severity === 'WARNING' && !config.enableWarnings) return false;
    return true;
  });
};

// ─── Main Engine ──────────────────────────────────

export const runValidationPipeline = (
  analysis: RequirementsAnalysis,
  config: ValidationConfig = {},
  registry?: ValidationRegistry
): ValidationReport => {
  const start = Date.now();
  const mergedConfig: ValidationConfig = { ...DEFAULT_VALIDATION_CONFIG, ...config };
  const ctx = createContext(mergedConfig);
  const rules = (registry ?? createDefaultRegistry()).getAll();
  const allIssues: ValidationIssue[] = [];

  for (const rule of rules) {
    if (mergedConfig.stopOnCritical && allIssues.some((i) => i.severity === 'CRITICAL')) break;
    if (mergedConfig.stopOnError && allIssues.some((i) => i.severity === 'ERROR' || i.severity === 'CRITICAL')) break;
    if (mergedConfig.maxIssues && allIssues.length >= mergedConfig.maxIssues) break;

    const ruleIssues = rule.evaluate(analysis, ctx);
    allIssues.push(...ruleIssues);
  }

  const filtered = filterIssues(allIssues, mergedConfig);
  if (mergedConfig.maxIssues) {
    filtered.splice(mergedConfig.maxIssues);
  }

  const summary = buildValidationSummary(filtered);
  const hasError = summary.critical > 0 || summary.errors > 0;

  return {
    status: hasError ? 'FAIL' : 'PASS',
    summary,
    issues: filtered,
    metrics: {
      ruleCount: rules.length,
      executedRules: rules.length,
      durationMs: Date.now() - start,
      validatedObjects: collectIds(analysis).size,
    },
  };
};
