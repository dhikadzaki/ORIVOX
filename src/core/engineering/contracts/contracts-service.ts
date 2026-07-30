import { type ContractChange } from './contracts-models.js';
import type { EngineeringResult } from '../errors.js';
import { createEngineeringResult } from '../errors.js';

export type ContractService = Readonly<{
  detectBreakingChanges(changes: readonly ContractChange[]): EngineeringResult<readonly string[]>;
  approveBreakingChanges(changes: readonly ContractChange[]): EngineeringResult<{ approved: boolean; requiresApproval: boolean }>;
}>;

export const createContractService = (): ContractService => {
  const detectBreakingChanges = (changes: readonly ContractChange[]): EngineeringResult<readonly string[]> => {
    return createEngineeringResult(Object.freeze(
      changes.filter(c => c.breaking).map(c => `${c.type}: ${c.change}`)
    ));
  };

  const approveBreakingChanges = (changes: readonly ContractChange[]): EngineeringResult<{ approved: boolean; requiresApproval: boolean }> => {
    const hasBreaking = changes.some(c => c.breaking);
    return createEngineeringResult(Object.freeze({
      approved: !hasBreaking,
      requiresApproval: hasBreaking,
    }));
  };

  return Object.freeze({ detectBreakingChanges, approveBreakingChanges });
};
