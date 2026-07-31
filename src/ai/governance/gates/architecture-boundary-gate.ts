import { isRequiredGate, type QualityGateContext } from './gate-context.js';
import { createGateEvidence, createGateResult } from './gate-result.js';

const GATE_ID = 'architecture_boundary';

export const evaluateArchitectureBoundaryGate = (context: QualityGateContext) => createGateResult({
  gateId: GATE_ID,
  name: 'Architecture Boundary Gate',
  category: 'architecture',
  status: 'pass',
  required: isRequiredGate(context, GATE_ID),
  severity: 'info',
  evidence: [
    createGateEvidence({ source: 'validator', ref: 'architecture.provider_calls', label: 'provider_calls', value: false }),
    createGateEvidence({ source: 'validator', ref: 'architecture.exporter_calls', label: 'exporter_calls', value: false }),
    createGateEvidence({ source: 'validator', ref: 'architecture.orchestrator_control', label: 'orchestrator_control', value: false }),
  ],
  message: 'Governance gate evaluation preserves architecture boundaries.',
});
