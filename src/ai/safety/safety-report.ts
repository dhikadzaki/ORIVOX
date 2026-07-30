import { deepFreeze } from '../../core/deep-freeze.js';
import {
  DEFAULT_SAFETY_POLICY,
  dispositionForThreats,
  passedForDisposition,
  scoreForThreats,
} from './safety-policy.js';
import type {
  GroundingSummary,
  SafetyCheckResult,
  SafetyConfig,
  SafetyConfigurationSummary,
  SafetyReport,
  SafetyStage,
  SafetyThreat,
} from './safety.types.js';

const severityOrder = DEFAULT_SAFETY_POLICY.severityRank;

export const threatIdentity = (threat: Omit<SafetyThreat, 'id'>): string =>
  [threat.stage, threat.type, threat.ruleId, threat.location, threat.evidence ?? '']
    .map((part) => part.trim().toLocaleLowerCase('en-US').replace(/\s+/gu, ' '))
    .join('|');

export const createSafetyThreat = (threat: Omit<SafetyThreat, 'id'>): SafetyThreat =>
  deepFreeze({ ...threat, id: threatIdentity(threat) });

export const sortAndDeduplicateThreats = (
  threats: readonly SafetyThreat[]
): readonly SafetyThreat[] => {
  const byId = new Map<string, SafetyThreat>();
  for (const threat of threats) {
    if (!byId.has(threat.id)) byId.set(threat.id, threat);
  }
  return deepFreeze(
    [...byId.values()].sort((left, right) => {
      if (left.severity !== right.severity) return severityOrder[left.severity] - severityOrder[right.severity];
      if (left.stage !== right.stage) return left.stage.localeCompare(right.stage);
      if (left.type !== right.type) return left.type.localeCompare(right.type);
      if (left.location !== right.location) return left.location.localeCompare(right.location);
      return left.id.localeCompare(right.id);
    })
  );
};

export const configurationSummary = (config: SafetyConfig): SafetyConfigurationSummary =>
  deepFreeze({
    injectionDetection: config.enableInjectionDetection,
    groundingCheck: config.enableGroundingCheck,
    contentFilter: config.enableContentFilter,
    sensitiveDataDetection: config.enableSensitiveDataDetection,
    maxInputLength: config.maxInputLength,
    maxOutputLength: config.maxOutputLength,
    severityThreshold: config.severityThreshold,
    strictMode: config.strictMode,
    blockedPatternCount: config.blockedPatterns.length,
    allowedPatternCount: config.allowedPatterns.length,
  });

export const createSafetyReport = (details: {
  stage: SafetyStage;
  threats: readonly SafetyThreat[];
  warnings?: readonly string[];
  groundingSummary?: GroundingSummary;
  checksExecuted: readonly string[];
  checksSkipped: readonly string[];
  config: SafetyConfig;
  inputSize: number;
  outputSize: number;
}): SafetyReport => {
  const threats = sortAndDeduplicateThreats(details.threats);
  const disposition = dispositionForThreats(threats);
  const scoreBreakdown = scoreForThreats(threats);
  return deepFreeze({
    passed: passedForDisposition(disposition),
    disposition,
    score: scoreBreakdown.final,
    scoreBreakdown,
    stage: details.stage,
    threats,
    warnings: [...(details.warnings ?? [])],
    ...(details.groundingSummary === undefined ? {} : { groundingSummary: details.groundingSummary }),
    checksExecuted: [...details.checksExecuted],
    checksSkipped: [...details.checksSkipped],
    configurationSummary: configurationSummary(details.config),
    metrics: {
      inputSize: details.inputSize,
      outputSize: details.outputSize,
      threatCount: threats.length,
    },
  });
};

export const safetyCheckResultFromReport = (report: SafetyReport): SafetyCheckResult =>
  deepFreeze({
    passed: report.passed,
    disposition: report.disposition,
    score: report.score,
    threats: report.threats,
    warnings: report.warnings,
    report,
  });
