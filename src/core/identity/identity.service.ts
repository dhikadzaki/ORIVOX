import { IdentityEngine, OrivoxIdentity, ScopeEvaluation } from './identity.types.js';
import { identityProfile } from './identity.profile.js';
import { evaluateScope } from './scope-classifier.js';
import { cloneFrozen } from '../deep-freeze.js';

export const createIdentityEngine = (): IdentityEngine => {
  return {
    getIdentity: (): OrivoxIdentity =>
      cloneFrozen<OrivoxIdentity>(identityProfile),
    evaluateScope: (request: string): ScopeEvaluation => evaluateScope(request),
  };
};
