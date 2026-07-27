import {
  KnowledgePackageManifest,
  KnowledgeTaxonomy,
  KnowledgeValidationIssue,
  KnowledgeValidationResult,
} from '../domain/index.js';
import { calculateKnowledgePackageChecksum } from '../services/knowledge-checksum.js';
import { validatePackageDependencyGraph } from './dependency-validator.js';
import { validateKnowledgeManifest } from './manifest-validator.js';
import {
  addIssue,
  isNonEmptyString,
  isObjectRecord,
} from './validation-helpers.js';

const emptyPackageChecksum = calculateKnowledgePackageChecksum({
  sources: [],
  records: [],
  relationships: [],
});

export const validateKnowledgeManifestCatalog = (
  manifests: KnowledgePackageManifest[],
  taxonomy: KnowledgeTaxonomy,
  options: { requireAllTaxonomyPackages?: boolean } = {}
): KnowledgeValidationResult => {
  const issues: KnowledgeValidationIssue[] = [];
  const validManifests: KnowledgePackageManifest[] = [];

  if (!Array.isArray(manifests)) {
    addIssue(
      issues,
      'MANIFEST_CATALOG_INVALID',
      'manifests',
      'Manifest catalog must be an array.'
    );
    return { valid: false, issues };
  }
  if (!isObjectRecord(taxonomy) || !Array.isArray(taxonomy.domains)) {
    addIssue(
      issues,
      'MANIFEST_CATALOG_TAXONOMY_INVALID',
      'taxonomy',
      'A valid taxonomy is required to validate the manifest catalog.'
    );
    return { valid: false, issues };
  }

  manifests.forEach((manifest, index) => {
    if (!isObjectRecord(manifest)) {
      addIssue(
        issues,
        'MANIFEST_CATALOG_ENTRY_INVALID',
        `manifests[${index}]`,
        'Manifest catalog entries must be objects.'
      );
      return;
    }
    const typedManifest = manifest as unknown as KnowledgePackageManifest;
    validManifests.push(typedManifest);
    issues.push(
      ...validateKnowledgeManifest(typedManifest, `manifests[${index}]`).issues
    );
    if (
      typedManifest.knowledgeCount === 0 &&
      typedManifest.relationshipCount === 0 &&
      typedManifest.sourceCount === 0 &&
      typedManifest.checksum !== emptyPackageChecksum
    ) {
      addIssue(
        issues,
        'EMPTY_PACKAGE_CHECKSUM_MISMATCH',
        `manifests[${index}].checksum`,
        `Empty package metadata must use ${emptyPackageChecksum}.`
      );
    }
  });
  issues.push(...validatePackageDependencyGraph(validManifests).issues);

  const manifestsById = new Map<string, KnowledgePackageManifest[]>();
  for (const manifest of validManifests) {
    if (!isNonEmptyString(manifest.id)) continue;
    manifestsById.set(manifest.id, [
      ...(manifestsById.get(manifest.id) ?? []),
      manifest,
    ]);
  }
  const domains = Array.isArray(taxonomy.domains) ? taxonomy.domains : [];
  const domainsById = new Map(domains.map((domain) => [domain.id, domain]));

  if (options.requireAllTaxonomyPackages !== false) {
    for (const domain of domains) {
      const count = manifestsById.get(domain.packageId)?.length ?? 0;
      if (count !== 1) {
        addIssue(
          issues,
          'TAXONOMY_PACKAGE_MANIFEST_COUNT_INVALID',
          `taxonomy.domains.${domain.id}.packageId`,
          `Taxonomy package '${domain.packageId}' requires exactly one discovered manifest.`
        );
      }
    }
  }
  for (const domain of domains) {
    const ownerManifests = manifestsById.get(domain.packageId) ?? [];
    if (
      ownerManifests.length === 1 &&
      (!Array.isArray(ownerManifests[0].taxonomyDomains) ||
        !ownerManifests[0].taxonomyDomains.includes(domain.id))
    ) {
      addIssue(
        issues,
        'MANIFEST_TAXONOMY_DOMAIN_MISSING',
        `taxonomy.domains.${domain.id}`,
        `Owning package '${domain.packageId}' does not claim taxonomy domain '${domain.id}'.`
      );
    }
  }
  validManifests.forEach((manifest, manifestIndex) => {
    const domains = Array.isArray(manifest.taxonomyDomains)
      ? manifest.taxonomyDomains
      : [];
    for (const [domainIndex, domainId] of domains.entries()) {
      const domain = domainsById.get(domainId);
      if (!domain || domain.packageId !== manifest.id) {
        addIssue(
          issues,
          'MANIFEST_TAXONOMY_OWNER_MISMATCH',
          `manifests[${manifestIndex}].taxonomyDomains[${domainIndex}]`,
          `Taxonomy domain '${domainId}' is not owned by package '${manifest.id}'.`
        );
      }
    }
  });

  return { valid: issues.length === 0, issues };
};
