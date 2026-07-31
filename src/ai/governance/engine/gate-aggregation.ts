import type { QualityGateResult, QualityGateStatus } from '../models/index.js';

export const aggregateQualityGateStatus = (results: readonly QualityGateResult[]): QualityGateStatus => {
  if (results.some((result) => result.status === 'blocked')) return 'blocked';
  if (results.some((result) => result.required && result.status === 'fail')) return 'fail';
  if (results.some((result) => result.status === 'warn')) return 'warn';
  if (results.length > 0 && results.every((result) => result.status === 'pass')) return 'pass';
  if (results.length > 0 && results.every((result) => result.status === 'not_applicable')) return 'not_applicable';
  if (results.length > 0 && results.every((result) => result.status === 'skipped')) return 'skipped';
  if (results.some((result) => result.status === 'fail')) return 'warn';
  return 'not_applicable';
};

export const getFailedRequiredGates = (results: readonly QualityGateResult[]): readonly QualityGateResult[] =>
  Object.freeze(results.filter((result) => result.required && result.status === 'fail'));

export const getBlockedGates = (results: readonly QualityGateResult[]): readonly QualityGateResult[] =>
  Object.freeze(results.filter((result) => result.status === 'blocked'));

export const getWarningGates = (results: readonly QualityGateResult[]): readonly QualityGateResult[] =>
  Object.freeze(results.filter((result) => result.status === 'warn'));
