export const METRICS_SCHEMA_VERSION = '1.0';

export const isFailureStatus = (status: string): boolean =>
  status === 'failed' || status === 'cancelled' || status === 'timed-out' || status === 'invalid';

export const metricStatusFromValidity = (valid: boolean, partial: boolean, warningCount = 0): 'complete' | 'complete-with-warnings' | 'partial' | 'invalid' => {
  if (!valid) return 'invalid';
  if (partial) return 'partial';
  return warningCount > 0 ? 'complete-with-warnings' : 'complete';
};
