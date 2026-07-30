import type { TimelineSnapshot } from '../timeline/index.js';
import type { SafetyMetrics } from './metrics.types.js';

const stringValue = (value: unknown): string | undefined => typeof value === 'string' ? value : undefined;
const numberValue = (value: unknown): number | undefined => typeof value === 'number' && Number.isFinite(value) ? value : undefined;

export const buildSafetyMetrics = (timeline: TimelineSnapshot): SafetyMetrics => {
  const safety = timeline.entries.filter((entry) => entry.category === 'safety');
  const preflight = safety.find((entry) => entry.eventName.includes('.preflight.') && (entry.lifecycleType === 'completed' || entry.lifecycleType === 'rejected'));
  const postflight = safety.find((entry) => entry.eventName.includes('.postflight.') && (entry.lifecycleType === 'completed' || entry.lifecycleType === 'rejected'));
  const rejectionCount = safety.filter((entry) => entry.lifecycleType === 'rejected').length;
  const reviewRequiredCount = safety.filter((entry) => stringValue(entry.summary.disposition) === 'require-review').length;
  const dispositions = safety.map((entry) => stringValue(entry.summary.disposition)).filter((value): value is string => value !== undefined);
  const severityRank = new Map([['allow', 0], ['allow-with-warning', 1], ['require-review', 2], ['reject', 3]]);
  const highestDisposition = dispositions.sort((left, right) => (severityRank.get(right) ?? -1) - (severityRank.get(left) ?? -1))[0];
  return Object.freeze({
    availability: safety.length === 0 ? 'unavailable' as const : 'available' as const,
    ...(stringValue(preflight?.summary.disposition) === undefined ? {} : { preflightStatus: stringValue(preflight?.summary.disposition) }),
    ...(stringValue(postflight?.summary.disposition) === undefined ? {} : { postflightStatus: stringValue(postflight?.summary.disposition) }),
    preflightExecuted: safety.some((entry) => entry.eventName.includes('.preflight.')),
    postflightExecuted: safety.some((entry) => entry.eventName.includes('.postflight.')),
    warningCount: safety.filter((entry) => entry.severity === 'warning').length,
    reviewRequiredCount,
    rejectionCount,
    rejected: rejectionCount > 0,
    ...(highestDisposition === undefined ? {} : { highestDisposition }),
    ...(stringValue(safety.find((entry) => entry.lifecycleType === 'failed')?.summary.code) === undefined ? {} : { failureCode: stringValue(safety.find((entry) => entry.lifecycleType === 'failed')?.summary.code) }),
    summary: Object.freeze({
      ...(numberValue(preflight?.summary.threatCount) === undefined ? {} : { preflightThreatCount: numberValue(preflight?.summary.threatCount) }),
      ...(numberValue(postflight?.summary.threatCount) === undefined ? {} : { postflightThreatCount: numberValue(postflight?.summary.threatCount) }),
      ...(stringValue(postflight?.summary.groundingStatus) === undefined ? {} : { groundingStatus: stringValue(postflight?.summary.groundingStatus) }),
    }),
  });
};
