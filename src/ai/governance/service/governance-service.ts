import { createGovernanceEngine, evaluateGovernance, type GovernanceEngine, type GovernanceEngineInput, type GovernanceEngineResult } from '../engine/index.js';

export type GovernanceServiceInput = GovernanceEngineInput;
export type GovernanceServiceResult = GovernanceEngineResult;

export type GovernanceService = Readonly<{
  evaluate: (input: GovernanceServiceInput) => GovernanceServiceResult;
}>;

export const createGovernanceService = (engine: GovernanceEngine = createGovernanceEngine()): GovernanceService => Object.freeze({
  evaluate: (input: GovernanceServiceInput): GovernanceServiceResult => engine.evaluate(input),
});

export const evaluateGovernanceService = (input: GovernanceServiceInput): GovernanceServiceResult => evaluateGovernance(input);
