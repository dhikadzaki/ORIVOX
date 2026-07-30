import { DiagnosticError } from './diagnostic-errors.js';
import { DIAGNOSTIC_CATEGORIES, meetsMinimumSeverity } from './diagnostics-policy.js';
import { DEFAULT_DIAGNOSTIC_RULES } from './diagnostic-rule.js';
import type { DiagnosticRule, DiagnosticRuleRegistry, DiagnosticsPolicy } from './diagnostics.types.js';

const assertDiagnosticRule = (rule: DiagnosticRule): void => {
  if (typeof rule.id !== 'string' || rule.id.length === 0) {
    throw new DiagnosticError({ code: 'DIAGNOSTICS_CONFIGURATION_ERROR', message: 'Diagnostic rule id must be a non-empty string.' });
  }
  if (typeof rule.version !== 'string' || rule.version.length === 0) {
    throw new DiagnosticError({ code: 'DIAGNOSTICS_CONFIGURATION_ERROR', message: `Diagnostic rule '${rule.id}' must declare a version.` });
  }
  if (!DIAGNOSTIC_CATEGORIES.includes(rule.category)) {
    throw new DiagnosticError({ code: 'DIAGNOSTICS_CONFIGURATION_ERROR', message: `Diagnostic rule '${rule.id}' has an invalid category.` });
  }
  if (typeof rule.evaluate !== 'function') {
    throw new DiagnosticError({ code: 'DIAGNOSTICS_CONFIGURATION_ERROR', message: `Diagnostic rule '${rule.id}' must expose evaluate().` });
  }
};

export class DefaultDiagnosticRuleRegistry implements DiagnosticRuleRegistry {
  private readonly rules = new Map<string, DiagnosticRule>();

  constructor(rules: readonly DiagnosticRule[] = DEFAULT_DIAGNOSTIC_RULES) {
    for (const rule of rules) {
      this.register(rule);
    }
  }

  register(rule: DiagnosticRule): DiagnosticRuleRegistry {
    assertDiagnosticRule(rule);
    if (this.rules.has(rule.id)) {
      throw new DiagnosticError({ code: 'DIAGNOSTICS_CONFIGURATION_ERROR', message: `Duplicate diagnostic rule '${rule.id}'.` });
    }
    this.rules.set(rule.id, Object.freeze(rule));
    return this;
  }

  get(ruleId: string): DiagnosticRule | undefined {
    return this.rules.get(ruleId);
  }

  has(ruleId: string): boolean {
    return this.rules.has(ruleId);
  }

  list(): readonly DiagnosticRule[] {
    return Object.freeze([...this.rules.values()]);
  }

  resolve(policy: DiagnosticsPolicy): readonly DiagnosticRule[] {
    const enabledRuleIds = new Set(policy.enabledRules);
    const disabledRuleIds = new Set(policy.disabledRules);
    const enabledCategories = new Set(policy.enabledCategories);
    const unknownEnabled = [...enabledRuleIds].filter((ruleId) => !this.rules.has(ruleId));
    const unknownDisabled = [...disabledRuleIds].filter((ruleId) => !this.rules.has(ruleId));
    if (unknownEnabled.length > 0 || unknownDisabled.length > 0) {
      throw new DiagnosticError({
        code: 'DIAGNOSTICS_CONFIGURATION_ERROR',
        message: `Unknown diagnostic rule id(s): ${[...unknownEnabled, ...unknownDisabled].join(', ')}.`,
      });
    }
    return Object.freeze([...this.rules.values()].filter((rule) => {
      if (disabledRuleIds.has(rule.id)) return false;
      if (!enabledCategories.has(rule.category) && !enabledRuleIds.has(rule.id)) return false;
      if (rule.enabledByDefault === false && !enabledRuleIds.has(rule.id)) return false;
      return meetsMinimumSeverity(rule.defaultSeverity, policy.minimumSeverity) || enabledRuleIds.has(rule.id);
    }));
  }
}

export const createDiagnosticRuleRegistry = (rules: readonly DiagnosticRule[] = DEFAULT_DIAGNOSTIC_RULES): DiagnosticRuleRegistry => new DefaultDiagnosticRuleRegistry(rules);
