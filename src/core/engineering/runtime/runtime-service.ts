import { ENGINEERING_SCHEMA_VERSION, createEngineeringMetadata } from '../models.js';
import { type RuntimeVerificationReport, type RuntimeCheck, createRuntimeReportId } from './runtime-models.js';
import type { EngineeringResult } from '../errors.js';
import { createEngineeringResult } from '../errors.js';

export type RuntimeVerificationService = Readonly<{
  createReport(releaseId: string, environment: string, checks: readonly RuntimeCheck[]): EngineeringResult<RuntimeVerificationReport>;
  evaluateCanary(report: RuntimeVerificationReport): EngineeringResult<'continue' | 'rollback' | 'investigate'>;
}>;

export const createRuntimeVerificationService = (): RuntimeVerificationService => {
  const createReport = (releaseId: string, environment: string, checks: readonly RuntimeCheck[]): EngineeringResult<RuntimeVerificationReport> => {
    const allPassed = checks.every(c => c.passed);
    const report: RuntimeVerificationReport = Object.freeze({
      schemaVersion: ENGINEERING_SCHEMA_VERSION,
      reportId: createRuntimeReportId(),
      releaseId,
      environment,
      checks: Object.freeze(checks.map(c => Object.freeze({ ...c }))),
      allPassed,
      timestamp: new Date().toISOString(),
      metadata: createEngineeringMetadata(),
    });
    return createEngineeringResult(report);
  };

  const evaluateCanary = (report: RuntimeVerificationReport): EngineeringResult<'continue' | 'rollback' | 'investigate'> => {
    const failed = report.checks.filter(c => !c.passed);
    if (failed.length === 0) return createEngineeringResult('continue' as const);
    if (failed.some(c => c.type === 'health' || c.type === 'readiness')) return createEngineeringResult('rollback' as const);
    return createEngineeringResult('investigate' as const);
  };

  return Object.freeze({ createReport, evaluateCanary });
};
