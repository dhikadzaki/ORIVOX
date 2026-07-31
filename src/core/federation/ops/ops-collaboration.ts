import { createFedOpsError, type FedOpsResult } from '../federation-ops-models.js';
import type { CollaborationSpace, SharedArtifact, KnowledgeExchangePackage, FederatedProvider, MarketplacePackage, PackageAttestation } from '../federation-ops-models.js';

const ok = <T>(value: T): FedOpsResult<T> => ({ ok: true, value, values: [], errors: [] });
const fail = (code: string, msg: string): FedOpsResult<never> => ({ ok: false, values: [], errors: [createFedOpsError(code, msg)] });

export const createCollaborationService = () => {
  let collabSpaces: CollaborationSpace[] = [];
  let sharedArtifacts: SharedArtifact[] = [];
  let knowledgePackages: KnowledgeExchangePackage[] = [];
  let fedProviders: FederatedProvider[] = [];
  let mktPackages: MarketplacePackage[] = [];
  let attestations: PackageAttestation[] = [];

  return {
    createCollaborationSpace: (space: CollaborationSpace): FedOpsResult<CollaborationSpace> => { collabSpaces = [...collabSpaces, { ...space }]; return ok(space); },
    shareArtifact: (artifact: SharedArtifact): FedOpsResult<SharedArtifact> => { sharedArtifacts = [...sharedArtifacts, { ...artifact }]; return ok(artifact); },
    publishKnowledgePackage: (pkg: KnowledgeExchangePackage): FedOpsResult<KnowledgeExchangePackage> => { knowledgePackages = [...knowledgePackages, { ...pkg }]; return ok(pkg); },
    registerFederatedProvider: (provider: FederatedProvider): FedOpsResult<FederatedProvider> => { fedProviders = [...fedProviders, { ...provider }]; return ok(provider); },
    publishMarketplacePackage: (pkg: MarketplacePackage): FedOpsResult<MarketplacePackage> => { mktPackages = [...mktPackages, { ...pkg }]; return ok(pkg); },
    installMarketplacePackage: (packageId: string): FedOpsResult<MarketplacePackage> => {
      const idx = mktPackages.findIndex((p) => p.packageId === packageId);
      if (idx === -1) return fail('MARKETPLACE_PACKAGE_NOT_FOUND', 'Package not found.');
      mktPackages[idx] = { ...mktPackages[idx], installed: true };
      return ok(mktPackages[idx]);
    },
    recordAttestation: (attestation: PackageAttestation): FedOpsResult<PackageAttestation> => { attestations = [...attestations, { ...attestation }]; return ok(attestation); },
    revokeAttestation: (attestationId: string): FedOpsResult<PackageAttestation> => {
      const idx = attestations.findIndex((a) => a.attestationId === attestationId);
      if (idx === -1) return fail('ATTESTATION_NOT_FOUND', 'Attestation not found.');
      attestations[idx] = { ...attestations[idx], status: 'revoked' as const };
      return ok(attestations[idx]);
    },
  };
};

export type CollaborationService = ReturnType<typeof createCollaborationService>;
