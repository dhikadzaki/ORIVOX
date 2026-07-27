export type HealthStatus = 'PASS' | 'WARNING' | 'FAIL';

export type HealthCheckId =
  | 'workspace'
  | 'brain'
  | 'knowledge'
  | 'registry'
  | 'repository'
  | 'packages'
  | 'provider'
  | 'storage'
  | 'configuration'
  | 'filesystem'
  | 'versions'
  | 'dependencies'
  | 'project-structure'
  | 'build'
  | 'imports'
  | 'cli'
  | 'permissions';

export interface HealthCheckResult {
  id: HealthCheckId;
  label: string;
  status: HealthStatus;
  message: string;
  details?: string[];
  action?: string;
  repaired?: boolean;
}

export interface HealthReport {
  generatedAt: string;
  mode: 'startup' | 'doctor';
  status: HealthStatus;
  checks: HealthCheckResult[];
}

export type PatrolRequest =
  | { mode?: 'startup'; repair?: false }
  | { mode: 'doctor'; repair?: boolean };

export interface SystemPatrol {
  inspect(request?: PatrolRequest): Promise<HealthReport>;
}

export const summarizeHealth = (
  checks: HealthCheckResult[]
): HealthStatus => {
  if (checks.some((check) => check.status === 'FAIL')) return 'FAIL';
  if (checks.some((check) => check.status === 'WARNING')) return 'WARNING';
  return 'PASS';
};
