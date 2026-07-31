import type { QualityGateStatus } from '../models/index.js';
import { isRequiredGate, type QualityGateContext } from './gate-context.js';
import { createGateEvidence, createGateResult } from './gate-result.js';

const GATE_ID = 'final_approval';

const aggregate = (results: readonly { readonly status: QualityGateStatus; readonly required: boolean }[]): QualityGateStatus => {
  if (results.some((result) => result.status === 'blocked')) return 'blocked';
  if (results.some((result) => result.required && result.status === 'fail')) return 'fail';
  if (results.some((result) => result.status === 'warn')) return 'warn';
  if (results.length > 0 && results.every((result) => result.status === 'pass' || result.status === 'not_applicable' || result.status === 'skipped')) return 'pass';
  return 'not_applicable';
};

export const evaluateFinalApprovalGate = (context: QualityGateContext) => {
  const required = isRequiredGate(context, GATE_ID);
  const priorResults = context.priorResults ?? [];
  const status = aggregate(priorResults);
  return createGateResult({
    gateId: GATE_ID,
    name: 'Final Approval Gate',
    category: 'approval',
    status,
    required,
    severity: status === 'blocked' ? 'critical' : status === 'fail' ? 'high' : status === 'warn' ? 'medium' : 'info',
    evidence: [
      createGateEvidence({ source: 'validator', ref: 'gateResults', label: 'prior_gate_count', value: priorResults.length }),
      createGateEvidence({ source: 'validator', ref: 'gateResults.blocked', label: 'blocked_gate_count', value: priorResults.filter((result) => result.status === 'blocked').length }),
      createGateEvidence({ source: 'validator', ref: 'gateResults.failed', label: 'failed_gate_count', value: priorResults.filter((result) => result.status === 'fail').length }),
    ],
    findings: status === 'pass' ? [] : [`final_approval_${status}`],
    message: status === 'pass' ? 'Gate-level approval signal is positive.' : 'Gate-level approval signal requires governance attention.',
  });
};
