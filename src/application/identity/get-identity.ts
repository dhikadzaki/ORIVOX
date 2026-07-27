import {
  OrivoxIdentity,
  createIdentityEngine,
} from '../../core/identity/index.js';

export const getIdentity = async (): Promise<OrivoxIdentity> => {
  return createIdentityEngine().getIdentity();
};
