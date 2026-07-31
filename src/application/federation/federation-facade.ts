import {
  createFederationService,
  createIsolationService,
  createIdentityFederationService,
  createFederationOpsService,
  type FederationService,
  type IsolationService,
  type IdentityFederationService,
  type FederationOpsService,
} from '../../core/federation/index.js';

export interface FederationFacade {
  federation: FederationService;
  isolation: IsolationService;
  identity: IdentityFederationService;
  ops: FederationOpsService;
}

export const createFederationFacade = (): FederationFacade => ({
  federation: createFederationService(),
  isolation: createIsolationService(),
  identity: createIdentityFederationService(),
  ops: createFederationOpsService(),
});
