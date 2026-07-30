export type StreamGovernanceIntegrationPolicy = Readonly<{
  enabled: boolean;
  emitGovernanceSnapshotAvailable: boolean;
  emitGovernanceDecision: boolean;
  emitGovernanceWarnings: boolean;
  emitGovernanceErrors: boolean;
  requireGovernanceSafeVisibility: boolean;
  treatBlockAsInformationalOnly: true;
}>;

export const DEFAULT_STREAM_GOVERNANCE_INTEGRATION_POLICY: StreamGovernanceIntegrationPolicy = Object.freeze({
  enabled: true,
  emitGovernanceSnapshotAvailable: true,
  emitGovernanceDecision: true,
  emitGovernanceWarnings: true,
  emitGovernanceErrors: true,
  requireGovernanceSafeVisibility: true,
  treatBlockAsInformationalOnly: true,
});
