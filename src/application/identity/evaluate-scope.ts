import {
  ScopeEvaluation,
  createIdentityEngine,
} from '../../core/identity/index.js';

export const evaluateScope = async (
  request: string
): Promise<ScopeEvaluation> => {
  return createIdentityEngine().evaluateScope(request);
};
