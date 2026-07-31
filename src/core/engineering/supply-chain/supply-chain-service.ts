import { type DependencyInfo, type DependencyProposal, type SupplyChainPolicy, createProposalId } from './supply-chain-models.js';
import type { EngineeringResult } from '../errors.js';
import { createEngineeringResult, createEngineeringErrorResult, createEngineeringError } from '../errors.js';

export const DEFAULT_POLICY: SupplyChainPolicy = Object.freeze({
  allowList: Object.freeze([]),
  denyList: Object.freeze([]),
  maxVulnerabilitySeverity: 'medium',
  requireLicense: true,
  requireIntegrity: true,
  requireApprovalForNew: true,
});

export type SupplyChainService = Readonly<{
  createProposal(action: 'add' | 'remove' | 'upgrade', dep: DependencyInfo, reason: string): EngineeringResult<DependencyProposal>;
  validateProposal(proposal: DependencyProposal, policy?: SupplyChainPolicy): EngineeringResult<DependencyProposal>;
  checkPolicy(dep: DependencyInfo, policy: SupplyChainPolicy): EngineeringResult<{ allowed: boolean; reason?: string }>;
}>;

export const createSupplyChainService = (): SupplyChainService => {
  const createProposal = (action: 'add' | 'remove' | 'upgrade', dep: DependencyInfo, reason: string): EngineeringResult<DependencyProposal> => {
    const requiresApproval = action === 'add';
    const proposal: DependencyProposal = Object.freeze({
      proposalId: createProposalId(),
      action,
      dependency: Object.freeze({ ...dep, vulnerabilities: Object.freeze([...dep.vulnerabilities]) }),
      reason,
      compatibility: true,
      apiBreak: false,
      risk: dep.risk,
      requiresApproval,
    });
    return createEngineeringResult(proposal);
  };

  const validateProposal = (proposal: DependencyProposal, policy: SupplyChainPolicy = DEFAULT_POLICY): EngineeringResult<DependencyProposal> => {
    if (policy.denyList.includes(proposal.dependency.name)) {
      return createEngineeringErrorResult(
        createEngineeringError('DEPENDENCY_REJECTED', `Dependency ${proposal.dependency.name} is in the deny list`, undefined, 'SupplyChainService'),
      );
    }
    return createEngineeringResult(proposal);
  };

  const checkPolicy = (dep: DependencyInfo, policy: SupplyChainPolicy = DEFAULT_POLICY): EngineeringResult<{ allowed: boolean; reason?: string }> => {
    if (policy.denyList.includes(dep.name)) {
      return createEngineeringResult(Object.freeze({ allowed: false, reason: 'Dependency is denied' }));
    }
    if (dep.vulnerabilities.length > 0 && ['high', 'critical'].includes(dep.vulnerabilities[0] as string)) {
      return createEngineeringResult(Object.freeze({ allowed: false, reason: 'Dependency has known vulnerabilities' }));
    }
    return createEngineeringResult(Object.freeze({ allowed: true }));
  };

  return Object.freeze({ createProposal, validateProposal, checkPolicy });
};
