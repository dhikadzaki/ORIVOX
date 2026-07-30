export type DependencySource = 'npm' | 'github' | 'docker' | 'direct';

export type DependencyInfo = Readonly<{
  name: string;
  version: string;
  source: DependencySource;
  isDirect: boolean;
  license?: string;
  vulnerabilities: readonly string[];
  maintenanceStatus?: string;
  integrityChecksum?: string;
  risk: 'low' | 'medium' | 'high' | 'critical';
}>;

export type DependencyProposal = Readonly<{
  proposalId: string;
  action: 'add' | 'remove' | 'upgrade';
  dependency: DependencyInfo;
  reason: string;
  compatibility: boolean;
  apiBreak: boolean;
  risk: string;
  requiresApproval: boolean;
}>;

export type SupplyChainPolicy = Readonly<{
  allowList: readonly string[];
  denyList: readonly string[];
  maxVulnerabilitySeverity: string;
  requireLicense: boolean;
  requireIntegrity: boolean;
  requireApprovalForNew: boolean;
}>;

export const createProposalId = (id?: string): string =>
  id ?? `eng-dep-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
