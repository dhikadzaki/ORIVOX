import assert from 'node:assert';
import { describe, it } from 'node:test';

import {
  KnowledgePackage,
  KnowledgePackageSource,
  KnowledgeTaxonomy,
  KnowledgeIndex,
  RelationshipIndex,
  calculateKnowledgePackageChecksum,
  createBrainRegistry,
  createBundledKnowledgePackageSource,
  createCoverageTracker,
  createKnowledge,
  createKnowledgeIndex,
  createKnowledgeLoader,
  createKnowledgePackageInstaller,
  createKnowledgePackageValidator,
  createPermanentKnowledgeRegistry,
  createRelationshipIndex,
  validateKnowledgeManifest,
  validateKnowledgeManifestCatalog,
  validateKnowledgeRecord,
  validateKnowledgeSource,
  validateKnowledgeTaxonomy,
  validateKnowledgeWorkQueue,
  validatePackageDependencyGraph,
} from '../../../../src/core/brain/index.js';

const createFoundationHarness = (source = createBundledKnowledgePackageSource()) => {
  const loader = createKnowledgeLoader(source);
  const repository = createPermanentKnowledgeRegistry();
  const index = createKnowledgeIndex();
  const relationshipIndex = createRelationshipIndex();
  const installer = createKnowledgePackageInstaller({
    loader,
    validator: createKnowledgePackageValidator(loader.getTaxonomy()),
    repository,
    index,
    relationshipIndex,
  });
  return { loader, repository, index, relationshipIndex, installer };
};

const createMutableSource = (initialPackage: KnowledgePackage) => {
  const bundled = createBundledKnowledgePackageSource();
  let currentPackage = structuredClone(initialPackage);
  const source: KnowledgePackageSource = {
    discoverManifests: () => [structuredClone(currentPackage.manifest)],
    loadPackage: (packageId) =>
      packageId === currentPackage.manifest.id
        ? structuredClone(currentPackage)
        : undefined,
    getTaxonomy: () => bundled.getTaxonomy(),
    getWorkQueue: () => bundled.getWorkQueue(),
    getSchemas: () => bundled.getSchemas(),
  };
  return {
    source,
    replace: (knowledgePackage: KnowledgePackage) => {
      currentPackage = structuredClone(knowledgePackage);
    },
  };
};

const createMultiPackageSource = (initialPackages: KnowledgePackage[]) => {
  const bundled = createBundledKnowledgePackageSource();
  const packages = new Map(
    initialPackages.map((knowledgePackage) => [
      knowledgePackage.manifest.id,
      structuredClone(knowledgePackage),
    ])
  );
  const source: KnowledgePackageSource = {
    discoverManifests: () =>
      Array.from(packages.values(), (knowledgePackage) =>
        structuredClone(knowledgePackage.manifest)
      ),
    loadPackage: (packageId) => {
      const knowledgePackage = packages.get(packageId);
      return knowledgePackage ? structuredClone(knowledgePackage) : undefined;
    },
    getTaxonomy: () => bundled.getTaxonomy(),
    getWorkQueue: () => bundled.getWorkQueue(),
    getSchemas: () => bundled.getSchemas(),
  };
  return {
    source,
    replace: (knowledgePackage: KnowledgePackage) => {
      packages.set(
        knowledgePackage.manifest.id,
        structuredClone(knowledgePackage)
      );
    },
  };
};

const createCrossPackageRelationship = (
  foundation: KnowledgePackage
): KnowledgePackage => {
  const knowledgePackage: KnowledgePackage = {
    manifest: {
      id: 'architecture-styles',
      name: 'Architecture Styles',
      version: '1.0.0',
      description: 'Cross-package relationship ownership fixture.',
      dependencies: [
        { id: 'architecture-foundations', versionRange: '^1.0.0' },
      ],
      knowledgeCount: 0,
      relationshipCount: 1,
      sourceCount: 1,
      checksum: 'fnv1a32:00000000',
      status: 'ready',
      taxonomyDomains: ['architecture-styles'],
      lastReviewedAt: '2026-07-26',
    },
    sources: [structuredClone(foundation.sources[0])],
    records: [],
    relationships: [
      {
        id: 'architecture.styles.cross-package-edge',
        sourceId: 'architecture.foundation.separation-of-concerns',
        type: 'supports',
        targetId: 'architecture.foundation.modularity',
        explanation: 'A package-owned edge between installed foundation records.',
        strength: 'strong',
        evidenceReferences: [foundation.sources[0].id],
      },
    ],
  };
  knowledgePackage.manifest.checksum =
    calculateKnowledgePackageChecksum(knowledgePackage);
  return knowledgePackage;
};

describe('Software Architecture Knowledge Foundation', () => {
  it('exposes machine-readable schemas and validates the starter manifest', () => {
    const loader = createKnowledgeLoader(createBundledKnowledgePackageSource());
    const schemas = loader.getSchemas();
    const knowledgePackage = loader.load('architecture-foundations');

    assert.strictEqual(typeof schemas.knowledgeRecord, 'object');
    assert.strictEqual(typeof schemas.relationship, 'object');
    assert.strictEqual(typeof schemas.source, 'object');
    assert.strictEqual(typeof schemas.packageManifest, 'object');
    assert.strictEqual(typeof schemas.taxonomy, 'object');
    assert.strictEqual(typeof schemas.workQueue, 'object');
    assert(validateKnowledgeManifest(knowledgePackage.manifest).valid);
  });

  it('loads the complete architecture-foundations starter package', () => {
    const loader = createKnowledgeLoader(createBundledKnowledgePackageSource());
    const knowledgePackage = loader.load('architecture-foundations');

    assert.strictEqual(knowledgePackage.records.length, 20);
    assert.strictEqual(knowledgePackage.relationships.length, 28);
    assert.strictEqual(knowledgePackage.sources.length, 9);
    assert(knowledgePackage.records.every((record) => record.status === 'verified'));
  });

  it('validates every source, record, relationship, checksum, and taxonomy ID', () => {
    const harness = createFoundationHarness();
    const result = harness.installer.install('architecture-foundations');

    assert.strictEqual(result.installed, true, result.errors.join('\n'));
    assert.strictEqual(result.errors.length, 0);
    assert.strictEqual(harness.repository.getAllRecords().length, 20);
    assert.strictEqual(harness.repository.getAllRelationships().length, 28);
  });

  it('detects duplicate record IDs', () => {
    const source = createBundledKnowledgePackageSource();
    const knowledgePackage = source.loadPackage('architecture-foundations');
    assert(knowledgePackage);
    knowledgePackage.records.push(structuredClone(knowledgePackage.records[0]));
    knowledgePackage.manifest.knowledgeCount = knowledgePackage.records.length;
    knowledgePackage.manifest.checksum =
      calculateKnowledgePackageChecksum(knowledgePackage);

    const harness = createFoundationHarness();
    const validation = createKnowledgePackageValidator(
      harness.loader.getTaxonomy()
    ).validate(
      knowledgePackage,
      harness.repository,
      harness.loader.discover()
    );

    assert(validation.issues.some((issue) => issue.code === 'DUPLICATE_ID'));
  });

  it('rejects relationships with missing targets', () => {
    const source = createBundledKnowledgePackageSource();
    const knowledgePackage = source.loadPackage('architecture-foundations');
    assert(knowledgePackage);
    knowledgePackage.relationships[0].targetId = 'architecture.foundation.missing';
    knowledgePackage.manifest.checksum =
      calculateKnowledgePackageChecksum(knowledgePackage);

    const harness = createFoundationHarness();
    const validation = createKnowledgePackageValidator(
      harness.loader.getTaxonomy()
    ).validate(
      knowledgePackage,
      harness.repository,
      harness.loader.discover()
    );

    assert(
      validation.issues.some(
        (issue) => issue.code === 'RELATIONSHIP_TARGET_MISSING'
      )
    );
  });

  it('rejects stale package checksums', () => {
    const source = createBundledKnowledgePackageSource();
    const knowledgePackage = source.loadPackage('architecture-foundations');
    assert(knowledgePackage);
    knowledgePackage.records[0].summary = 'Changed without updating checksum.';

    const harness = createFoundationHarness();
    const validation = createKnowledgePackageValidator(
      harness.loader.getTaxonomy()
    ).validate(
      knowledgePackage,
      harness.repository,
      harness.loader.discover()
    );

    assert(
      validation.issues.some(
        (issue) => issue.code === 'PACKAGE_CHECKSUM_MISMATCH'
      )
    );
  });

  it('rejects missing package dependencies and circular dependency graphs', () => {
    const source = createBundledKnowledgePackageSource();
    const knowledgePackage = source.loadPackage('architecture-foundations');
    assert(knowledgePackage);
    knowledgePackage.manifest.dependencies = [
      { id: 'missing-package', versionRange: '>=1.0.0' },
    ];

    const harness = createFoundationHarness();
    const validation = createKnowledgePackageValidator(
      harness.loader.getTaxonomy()
    ).validate(
      knowledgePackage,
      harness.repository,
      [knowledgePackage.manifest]
    );
    assert(
      validation.issues.some(
        (issue) => issue.code === 'PACKAGE_DEPENDENCY_MISSING'
      )
    );

    const first = structuredClone(knowledgePackage.manifest);
    const second = structuredClone(knowledgePackage.manifest);
    first.id = 'first';
    first.dependencies = [{ id: 'second', versionRange: '*' }];
    second.id = 'second';
    second.dependencies = [{ id: 'first', versionRange: '*' }];
    assert(
      validatePackageDependencyGraph([first, second]).issues.some(
        (issue) => issue.code === 'CIRCULAR_PACKAGE_DEPENDENCY'
      )
    );
  });

  it('reports a missing package without mutating repository state', () => {
    const harness = createFoundationHarness();

    const result = harness.installer.install('missing-package');

    assert.strictEqual(result.installed, false);
    assert(result.errors.some((error) => error.includes('was not found')));
    assert.strictEqual(harness.repository.getInstalledPackages().length, 0);
  });

  it('indexes exact IDs, types, tags, packages, and statuses', () => {
    const harness = createFoundationHarness();
    assert(harness.installer.install('architecture-foundations').installed);

    const exact = harness.index.search({
      id: 'architecture.foundation.modularity',
    });
    const filtered = harness.index.search({
      text: 'modularity',
      types: ['architecture-foundation'],
      tags: ['modularity'],
      packageIds: ['architecture-foundations'],
      statuses: ['verified'],
    });

    assert.strictEqual(exact[0]?.record.id, 'architecture.foundation.modularity');
    assert(filtered.some((result) => result.record.id.endsWith('.modularity')));
  });

  it('retrieves relevant permanent knowledge deterministically', () => {
    const brain = createBrainRegistry();
    const query = {
      text: 'reduce coupling between business logic and infrastructure',
      statuses: ['verified'] as const,
      limit: 10,
    };
    const first = brain.retrieval.searchKnowledge({
      ...query,
      statuses: [...query.statuses],
    });
    const second = brain.retrieval.searchKnowledge({
      ...query,
      statuses: [...query.statuses],
    });
    const ids = first.map((result) => result.record.id);

    assert.deepStrictEqual(first, second);
    assert(ids.includes('architecture.foundation.coupling'));
    assert(ids.includes('architecture.foundation.separation-of-concerns'));
    assert(ids.includes('architecture.foundation.dependency-direction'));
  });

  it('traverses typed relationships without making decisions', () => {
    const brain = createBrainRegistry();
    const traversed = brain.retrieval.traverseKnowledge({
      recordId: 'architecture.foundation.separation-of-concerns',
      types: ['supports'],
      direction: 'outgoing',
      depth: 2,
    });

    assert(
      traversed.some(
        (result) => result.record.id === 'architecture.foundation.modularity'
      )
    );
    assert(traversed.every((result) => result.relationship.type === 'supports'));
  });

  it('supports version upgrades and rejects non-newer package versions', () => {
    const bundled = createBundledKnowledgePackageSource();
    const initial = bundled.loadPackage('architecture-foundations');
    assert(initial);
    const mutable = createMutableSource(initial);
    const harness = createFoundationHarness(mutable.source);
    assert(harness.installer.install('architecture-foundations').installed);

    const sameVersion = harness.installer.install('architecture-foundations');
    assert.strictEqual(sameVersion.installed, false);
    assert(
      sameVersion.errors.some((error) =>
        error.includes('PACKAGE_VERSION_NOT_NEWER')
      )
    );

    const upgrade = structuredClone(initial);
    upgrade.manifest.version = '1.1.0';
    upgrade.records[0].summary = `${upgrade.records[0].summary} Reviewed.`;
    upgrade.manifest.checksum = calculateKnowledgePackageChecksum(upgrade);
    mutable.replace(upgrade);

    const result = harness.installer.install('architecture-foundations');
    assert.strictEqual(result.installed, true, result.errors.join('\n'));
    assert.strictEqual(result.upgraded, true);
    assert(
      harness.repository
        .getRecordById(upgrade.records[0].id)
        ?.summary.endsWith('Reviewed.')
    );
  });

  it('rejects taxonomy mappings outside the package-owned domain', () => {
    const bundled = createBundledKnowledgePackageSource();
    const knowledgePackage = bundled.loadPackage('architecture-foundations');
    assert(knowledgePackage);
    knowledgePackage.records[0].taxonomyIds.push('security-confidentiality');
    knowledgePackage.manifest.checksum =
      calculateKnowledgePackageChecksum(knowledgePackage);

    const harness = createFoundationHarness();
    const validation = createKnowledgePackageValidator(
      harness.loader.getTaxonomy()
    ).validate(
      knowledgePackage,
      harness.repository,
      harness.loader.discover()
    );

    assert(
      validation.issues.some(
        (issue) => issue.code === 'RECORD_TAXONOMY_DOMAIN_NOT_CLAIMED'
      )
    );
  });

  it('rejects malformed JSON values without mutating the registry', () => {
    const bundled = createBundledKnowledgePackageSource();
    const malformed = bundled.loadPackage('architecture-foundations');
    assert(malformed);
    (malformed.records[0] as unknown as Record<string, unknown>).sources = null;
    malformed.manifest.dependencies = [
      null as unknown as KnowledgePackage['manifest']['dependencies'][number],
    ];
    malformed.manifest.checksum = calculateKnowledgePackageChecksum(malformed);
    const mutable = createMutableSource(malformed);
    const harness = createFoundationHarness(mutable.source);

    const result = harness.installer.install('architecture-foundations');

    assert.strictEqual(result.installed, false);
    assert.strictEqual(harness.repository.getAllRecords().length, 0);
    assert(
      result.errors.some(
        (error) =>
          error.includes('PACKAGE_ITEM_INVALID') ||
          error.includes('RECORD_SOURCES_INVALID')
      )
    );
  });

  it('rejects package aliases and discovery metadata mismatches', () => {
    const bundled = createBundledKnowledgePackageSource();
    const foundation = bundled.loadPackage('architecture-foundations');
    assert(foundation);
    const aliasSource: KnowledgePackageSource = {
      discoverManifests: () => [structuredClone(foundation.manifest)],
      loadPackage: () => structuredClone(foundation),
      getTaxonomy: () => bundled.getTaxonomy(),
      getWorkQueue: () => bundled.getWorkQueue(),
      getSchemas: () => bundled.getSchemas(),
    };
    const aliasHarness = createFoundationHarness(aliasSource);
    const aliasResult = aliasHarness.installer.install('alias');
    assert.strictEqual(aliasResult.installed, false);
    assert(aliasResult.errors.some((error) => error.includes('PACKAGE_ID_MISMATCH')));
    assert.strictEqual(aliasHarness.repository.getInstalledPackages().length, 0);

    const mismatchedSource: KnowledgePackageSource = {
      ...aliasSource,
      discoverManifests: () => [
        { ...structuredClone(foundation.manifest), name: 'Different metadata' },
      ],
      loadPackage: (packageId) =>
        packageId === foundation.manifest.id
          ? structuredClone(foundation)
          : undefined,
    };
    const mismatchHarness = createFoundationHarness(mismatchedSource);
    const mismatchResult = mismatchHarness.installer.install(
      'architecture-foundations'
    );
    assert.strictEqual(mismatchResult.installed, false);
    assert(
      mismatchResult.errors.some((error) =>
        error.includes('PACKAGE_MANIFEST_DISCOVERY_MISMATCH')
      )
    );
    assert.strictEqual(mismatchHarness.repository.getInstalledPackages().length, 0);
  });

  it('rejects malformed optional specialized fields on every record type', () => {
    const bundled = createBundledKnowledgePackageSource();
    const knowledgePackage = bundled.loadPackage('architecture-foundations');
    assert(knowledgePackage);
    const record = knowledgePackage.records[0] as unknown as Record<
      string,
      unknown
    >;
    record.qualityAttributeScenarios = 'not-an-array';
    record.technologyProfile = {};
    record.domainProfile = {};
    knowledgePackage.manifest.checksum =
      calculateKnowledgePackageChecksum(knowledgePackage);

    const harness = createFoundationHarness();
    const validation = createKnowledgePackageValidator(
      harness.loader.getTaxonomy()
    ).validate(
      knowledgePackage,
      harness.repository,
      harness.loader.discover()
    );

    assert(
      validation.issues.some(
        (issue) => issue.code === 'QUALITY_SCENARIO_INVALID'
      )
    );
    assert(
      validation.issues.some(
        (issue) => issue.code === 'TECHNOLOGY_PROFILE_FIELD_REQUIRED'
      )
    );
    assert(
      validation.issues.some(
        (issue) => issue.code === 'DOMAIN_PROFILE_ARRAY_INVALID'
      )
    );
  });

  it('isolates progress observers from registry and index updates', () => {
    const harness = createFoundationHarness();
    const result = harness.installer.install(
      'architecture-foundations',
      (event) => {
        if (event.stage === 'record-installation') {
          throw new Error('Observer failure');
        }
      }
    );

    assert.strictEqual(result.installed, true, result.errors.join('\n'));
    assert.strictEqual(
      harness.index.search({ id: 'architecture.foundation.modularity' }).length,
      1
    );
    assert(
      harness.relationshipIndex.traverse({
        recordId: 'architecture.foundation.separation-of-concerns',
      }).length > 0
    );
  });

  it('rejects reentrant package installation from progress observers', () => {
    const harness = createFoundationHarness();
    let nestedResult: ReturnType<typeof harness.installer.install> | undefined;

    const result = harness.installer.install(
      'architecture-foundations',
      () => {
        nestedResult ??= harness.installer.install('architecture-foundations');
      }
    );

    assert.strictEqual(result.installed, true, result.errors.join('\n'));
    assert.strictEqual(nestedResult?.installed, false);
    assert(
      nestedResult?.errors.some((error) =>
        error.includes('PACKAGE_INSTALL_IN_PROGRESS')
      )
    );
    assert.strictEqual(
      harness.repository.getInstalledPackage('architecture-foundations')?.version,
      '1.0.0'
    );
  });

  it('rolls back repository and indexes when index rebuilding fails', () => {
    const source = createBundledKnowledgePackageSource();
    const loader = createKnowledgeLoader(source);
    const repository = createPermanentKnowledgeRegistry();
    const stableIndex = createKnowledgeIndex();
    const stableRelationshipIndex = createRelationshipIndex();
    const failingIndex: KnowledgeIndex = {
      rebuild: (records) => {
        if (records.length > 0) throw new Error('Index rebuild failed.');
        stableIndex.rebuild(records);
      },
      search: (query) => stableIndex.search(query),
      getRecordIds: () => stableIndex.getRecordIds(),
    };
    const relationshipIndex: RelationshipIndex = {
      rebuild: (records, relationships) =>
        stableRelationshipIndex.rebuild(records, relationships),
      traverse: (query) => stableRelationshipIndex.traverse(query),
      getRelationshipIds: () => stableRelationshipIndex.getRelationshipIds(),
    };
    const installer = createKnowledgePackageInstaller({
      loader,
      validator: createKnowledgePackageValidator(loader.getTaxonomy()),
      repository,
      index: failingIndex,
      relationshipIndex,
    });

    const result = installer.install('architecture-foundations');

    assert.strictEqual(result.installed, false);
    assert(result.errors.some((error) => error.includes('Index rebuild failed')));
    assert.strictEqual(repository.getInstalledPackages().length, 0);
    assert.deepStrictEqual(failingIndex.getRecordIds(), []);
    assert.deepStrictEqual(relationshipIndex.getRelationshipIds(), []);
  });

  it('removes only relationships owned by the upgraded package', () => {
    const bundled = createBundledKnowledgePackageSource();
    const foundation = bundled.loadPackage('architecture-foundations');
    assert(foundation);
    const relationshipPackage = createCrossPackageRelationship(foundation);
    const mutable = createMultiPackageSource([foundation, relationshipPackage]);
    const harness = createFoundationHarness(mutable.source);
    assert(harness.installer.install('architecture-foundations').installed);
    assert(harness.installer.install('architecture-styles').installed);
    assert.strictEqual(
      harness.repository.getRelationshipPackageId(
        'architecture.styles.cross-package-edge'
      ),
      'architecture-styles'
    );

    const upgrade = structuredClone(relationshipPackage);
    upgrade.manifest.version = '1.1.0';
    upgrade.manifest.relationshipCount = 0;
    upgrade.manifest.sourceCount = 0;
    upgrade.relationships = [];
    upgrade.sources = [];
    upgrade.manifest.checksum = calculateKnowledgePackageChecksum(upgrade);
    mutable.replace(upgrade);

    const result = harness.installer.install('architecture-styles');
    assert.strictEqual(result.installed, true, result.errors.join('\n'));
    assert.strictEqual(
      harness.repository.getRelationshipById(
        'architecture.styles.cross-package-edge'
      ),
      undefined
    );
    assert.strictEqual(harness.repository.getAllRelationships().length, 28);
    assert.strictEqual(harness.repository.getAllRecords().length, 20);
  });

  it('shares identical source metadata regardless of JSON property order', () => {
    const bundled = createBundledKnowledgePackageSource();
    const foundation = bundled.loadPackage('architecture-foundations');
    assert(foundation);
    const relationshipPackage = createCrossPackageRelationship(foundation);
    relationshipPackage.sources[0] = Object.fromEntries(
      Object.entries(relationshipPackage.sources[0]).reverse()
    ) as unknown as KnowledgePackage['sources'][number];
    relationshipPackage.manifest.checksum =
      calculateKnowledgePackageChecksum(relationshipPackage);
    const mutable = createMultiPackageSource([foundation, relationshipPackage]);
    const harness = createFoundationHarness(mutable.source);

    assert(harness.installer.install('architecture-foundations').installed);
    const result = harness.installer.install('architecture-styles');

    assert.strictEqual(result.installed, true, result.errors.join('\n'));
    assert.deepStrictEqual(
      harness.repository.getSourcePackageIds(relationshipPackage.sources[0].id),
      ['architecture-foundations', 'architecture-styles']
    );
  });

  it('rejects destructive upgrades atomically when another package uses a record', () => {
    const bundled = createBundledKnowledgePackageSource();
    const foundation = bundled.loadPackage('architecture-foundations');
    assert(foundation);
    const relationshipPackage = createCrossPackageRelationship(foundation);
    const mutable = createMultiPackageSource([foundation, relationshipPackage]);
    const harness = createFoundationHarness(mutable.source);
    assert(harness.installer.install('architecture-foundations').installed);
    assert(harness.installer.install('architecture-styles').installed);

    const upgrade = structuredClone(foundation);
    const removedId = 'architecture.foundation.modularity';
    upgrade.manifest.version = '1.1.0';
    upgrade.records = upgrade.records.filter((record) => record.id !== removedId);
    upgrade.relationships = upgrade.relationships.filter(
      (relationship) =>
        relationship.sourceId !== removedId && relationship.targetId !== removedId
    );
    const remainingRelationshipIds = new Set(
      upgrade.relationships.map((relationship) => relationship.id)
    );
    upgrade.records.forEach((record) => {
      record.relationshipIds = record.relationshipIds.filter((relationshipId) =>
        remainingRelationshipIds.has(relationshipId)
      );
    });
    upgrade.manifest.knowledgeCount = upgrade.records.length;
    upgrade.manifest.relationshipCount = upgrade.relationships.length;
    upgrade.manifest.checksum = calculateKnowledgePackageChecksum(upgrade);
    mutable.replace(upgrade);

    const result = harness.installer.install('architecture-foundations');
    assert.strictEqual(result.installed, false);
    assert(
      result.errors.some((error) =>
        error.includes('PACKAGE_UPGRADE_BREAKS_RELATIONSHIP')
      )
    );
    assert.strictEqual(
      harness.repository.getInstalledPackage('architecture-foundations')?.version,
      '1.0.0'
    );
    assert.strictEqual(harness.repository.getAllRecords().length, 20);
    assert(
      harness.repository.getRelationshipById(
        'architecture.styles.cross-package-edge'
      )
    );
  });

  it('removes package-owned sources that a valid upgrade omits', () => {
    const bundled = createBundledKnowledgePackageSource();
    const foundation = bundled.loadPackage('architecture-foundations');
    assert(foundation);
    const mutable = createMutableSource(foundation);
    const harness = createFoundationHarness(mutable.source);
    assert(harness.installer.install('architecture-foundations').installed);

    const upgrade = structuredClone(foundation);
    const removedSourceId = upgrade.sources[0].id;
    const replacementSourceId = upgrade.sources[1].id;
    upgrade.manifest.version = '1.1.0';
    upgrade.sources = upgrade.sources.filter(
      (source) => source.id !== removedSourceId
    );
    upgrade.records.forEach((record) => {
      const removedClaims = record.sources
        .filter((reference) => reference.sourceId === removedSourceId)
        .flatMap((reference) => reference.supportedClaims);
      record.sources = record.sources.filter(
        (reference) => reference.sourceId !== removedSourceId
      );
      if (removedClaims.length === 0) return;
      const replacement = record.sources.find(
        (reference) => reference.sourceId === replacementSourceId
      );
      if (replacement) {
        replacement.supportedClaims = Array.from(
          new Set([...replacement.supportedClaims, ...removedClaims])
        );
      } else {
        record.sources.push({
          sourceId: replacementSourceId,
          supportedClaims: Array.from(new Set(removedClaims)),
        });
      }
    });
    upgrade.relationships.forEach((relationship) => {
      relationship.evidenceReferences = Array.from(
        new Set(
          relationship.evidenceReferences.map((sourceId) =>
            sourceId === removedSourceId ? replacementSourceId : sourceId
          )
        )
      );
    });
    upgrade.manifest.sourceCount = upgrade.sources.length;
    upgrade.manifest.checksum = calculateKnowledgePackageChecksum(upgrade);
    mutable.replace(upgrade);

    const result = harness.installer.install('architecture-foundations');
    assert.strictEqual(result.installed, true, result.errors.join('\n'));
    assert.strictEqual(harness.repository.getSourceById(removedSourceId), undefined);
    assert.strictEqual(harness.repository.getAllSources().length, 8);
  });

  it('rejects upgrades that violate an installed dependent version range', () => {
    const bundled = createBundledKnowledgePackageSource();
    const foundation = bundled.loadPackage('architecture-foundations');
    assert(foundation);
    const dependent = createCrossPackageRelationship(foundation);
    const mutable = createMultiPackageSource([foundation, dependent]);
    const harness = createFoundationHarness(mutable.source);
    assert(harness.installer.install('architecture-foundations').installed);
    assert(harness.installer.install('architecture-styles').installed);

    const incompatibleUpgrade = structuredClone(foundation);
    incompatibleUpgrade.manifest.version = '2.0.0';
    mutable.replace(incompatibleUpgrade);
    const result = harness.installer.install('architecture-foundations');

    assert.strictEqual(result.installed, false);
    assert(
      result.errors.some((error) =>
        error.includes('PACKAGE_DEPENDENT_VERSION_MISMATCH')
      )
    );
    assert.strictEqual(
      harness.repository.getInstalledPackage('architecture-foundations')?.version,
      '1.0.0'
    );
  });

  it('normalizes package retrieval relevance to matched query terms', () => {
    const brain = createBrainRegistry();
    const items = brain.retrieval
      .search('architecture decision')
      .filter((item) => item.knowledgeId);

    assert(items.length > 0);
    assert(items.every((item) => item.relevance >= 1 && item.relevance <= 2));
  });

  it('rejects invalid records and invalid source metadata explicitly', () => {
    const source = createBundledKnowledgePackageSource();
    const knowledgePackage = source.loadPackage('architecture-foundations');
    assert(knowledgePackage);
    const invalidRecord = structuredClone(knowledgePackage.records[0]);
    delete (invalidRecord as unknown as Record<string, unknown>).summary;
    const recordValidation = validateKnowledgeRecord(
      invalidRecord,
      new Set(knowledgePackage.sources.map((item) => item.id))
    );
    assert.strictEqual(recordValidation.valid, false);
    assert(
      recordValidation.issues.some(
        (issue) => issue.code === 'RECORD_FIELD_REQUIRED'
      )
    );

    const invalidSource = structuredClone(knowledgePackage.sources[0]);
    invalidSource.authors = [];
    delete invalidSource.url;
    delete invalidSource.identifier;
    const sourceValidation = validateKnowledgeSource(invalidSource);
    assert.strictEqual(sourceValidation.valid, false);
    assert(
      sourceValidation.issues.some(
        (issue) => issue.code === 'SOURCE_LOCATOR_REQUIRED'
      )
    );
  });

  it('enforces strict versions and specialized record profiles', () => {
    const source = createBundledKnowledgePackageSource();
    const knowledgePackage = source.loadPackage('architecture-foundations');
    assert(knowledgePackage);
    const sourceIds = new Set(knowledgePackage.sources.map((item) => item.id));

    const invalidManifest = structuredClone(knowledgePackage.manifest);
    invalidManifest.version = '01.0.0';
    invalidManifest.dependencies = [
      { id: 'architecture-styles', versionRange: 'latest' },
    ];
    const manifestValidation = validateKnowledgeManifest(invalidManifest);
    assert(
      manifestValidation.issues.some(
        (issue) => issue.code === 'MANIFEST_VERSION_INVALID'
      )
    );
    assert(
      manifestValidation.issues.some(
        (issue) => issue.code === 'MANIFEST_DEPENDENCY_RANGE_INVALID'
      )
    );

    const qualityRecord = structuredClone(knowledgePackage.records[0]);
    qualityRecord.type = 'quality-attribute';
    assert(
      validateKnowledgeRecord(qualityRecord, sourceIds).issues.some(
        (issue) => issue.code === 'QUALITY_SCENARIO_REQUIRED'
      )
    );

    const technologyRecord = structuredClone(knowledgePackage.records[0]);
    technologyRecord.type = 'technology';
    assert(
      validateKnowledgeRecord(technologyRecord, sourceIds).issues.some(
        (issue) => issue.code === 'TECHNOLOGY_PROFILE_REQUIRED'
      )
    );

    const domainRecord = structuredClone(knowledgePackage.records[0]);
    domainRecord.type = 'domain-knowledge';
    assert(
      validateKnowledgeRecord(domainRecord, sourceIds).issues.some(
        (issue) => issue.code === 'DOMAIN_PROFILE_REQUIRED'
      )
    );
  });

  it('rejects schema-unknown fields, missing arrays, and domain-only mappings', () => {
    const source = createBundledKnowledgePackageSource();
    const knowledgePackage = source.loadPackage('architecture-foundations');
    assert(knowledgePackage);
    const record = knowledgePackage.records[0] as unknown as Record<
      string,
      unknown
    >;
    record.unexpected = true;
    delete record.relationshipIds;
    record.taxonomyIds = ['architecture-foundations'];
    knowledgePackage.manifest.checksum =
      calculateKnowledgePackageChecksum(knowledgePackage);
    const harness = createFoundationHarness();

    const validation = createKnowledgePackageValidator(
      harness.loader.getTaxonomy()
    ).validate(
      knowledgePackage,
      harness.repository,
      harness.loader.discover()
    );

    assert(validation.issues.some((issue) => issue.code === 'UNKNOWN_FIELD'));
    assert(
      validation.issues.some(
        (issue) => issue.code === 'PACKAGE_FIELD_ARRAY_INVALID'
      )
    );

    record.relationshipIds = [];
    delete record.unexpected;
    const completeShapeValidation = createKnowledgePackageValidator(
      harness.loader.getTaxonomy()
    ).validate(
      knowledgePackage,
      harness.repository,
      harness.loader.discover()
    );
    assert(
      completeShapeValidation.issues.some(
        (issue) => issue.code === 'RECORD_TAXONOMY_UNIT_REQUIRED'
      )
    );
  });

  it('rejects impossible dates, invalid taxonomy, and incomplete work queues', () => {
    const bundled = createBundledKnowledgePackageSource();
    const knowledgePackage = bundled.loadPackage('architecture-foundations');
    assert(knowledgePackage);
    const invalidSource = structuredClone(knowledgePackage.sources[0]);
    invalidSource.reviewedAt = '2026-02-30';
    invalidSource.publicationDate = '2026-99-99';
    assert.strictEqual(validateKnowledgeSource(invalidSource).valid, false);

    assert.strictEqual(validateKnowledgeTaxonomy(null).valid, false);

    const multiDomainTaxonomy = bundled.getTaxonomy();
    multiDomainTaxonomy.domains[1].packageId =
      multiDomainTaxonomy.domains[0].packageId;
    assert.strictEqual(
      validateKnowledgeTaxonomy(multiDomainTaxonomy).valid,
      true
    );
    const ownerCatalogValidation = validateKnowledgeManifestCatalog(
      bundled
        .discoverManifests()
        .filter((manifest) => manifest.id === 'architecture-foundations'),
      multiDomainTaxonomy,
      { requireAllTaxonomyPackages: false }
    );
    assert(
      ownerCatalogValidation.issues.some(
        (issue) => issue.code === 'MANIFEST_TAXONOMY_DOMAIN_MISSING'
      )
    );

    const collidingTaxonomy = bundled.getTaxonomy();
    collidingTaxonomy.domains[0].units[0].id =
      collidingTaxonomy.domains[1].id;
    assert(
      validateKnowledgeTaxonomy(collidingTaxonomy).issues.some(
        (issue) => issue.code === 'TAXONOMY_ID_COLLISION'
      )
    );

    const sharedTaxonomy: KnowledgeTaxonomy = {
      version: '1.0.0',
      domains: [
        {
          id: 'first-domain',
          name: 'First',
          description: 'First domain',
          packageId: 'shared-package',
          units: [{ id: 'first.unit', name: 'First unit' }],
        },
        {
          id: 'second-domain',
          name: 'Second',
          description: 'Second domain',
          packageId: 'shared-package',
          units: [{ id: 'second.unit', name: 'Second unit' }],
        },
      ],
    };
    const sharedQueue = {
      version: '1.0.0',
      reviewedAt: '2026-07-27',
      entries: [
        {
          packageId: 'shared-package',
          status: 'not-started',
          unitIds: ['first.unit', 'second.unit'],
        },
      ],
    };
    assert.strictEqual(
      validateKnowledgeWorkQueue(sharedQueue, sharedTaxonomy).valid,
      true
    );

    const taxonomy = bundled.getTaxonomy();
    const workQueue = bundled.getWorkQueue();
    workQueue.entries[0].unitIds.pop();
    const queueValidation = validateKnowledgeWorkQueue(workQueue, taxonomy);
    assert(
      queueValidation.issues.some(
        (issue) => issue.code === 'WORK_QUEUE_UNIT_MISSING'
      )
    );
  });

  it('calculates coverage from taxonomy units rather than file presence', () => {
    const harness = createFoundationHarness();
    assert(harness.installer.install('architecture-foundations').installed);
    const report = createCoverageTracker(
      harness.loader.getTaxonomy(),
      harness.repository,
      () => '2026-07-26'
    ).getReport();
    const foundation = report.domains.find(
      (domain) => domain.domainId === 'architecture-foundations'
    );
    const styles = report.domains.find(
      (domain) => domain.domainId === 'architecture-styles'
    );

    assert.strictEqual(report.totalDefinedUnits, 751);
    assert.strictEqual(report.totalCoveredUnits, 20);
    assert.strictEqual(foundation?.percentage, 100);
    assert.strictEqual(foundation?.status, 'verified');
    assert.strictEqual(styles?.percentage, 0);
    assert.strictEqual(styles?.status, 'not-started');
  });

  it('clones taxonomy configuration at every public boundary', () => {
    const harness = createFoundationHarness();
    const taxonomy = harness.loader.getTaxonomy();
    const knowledge = createKnowledge({
      repository: harness.repository,
      taxonomy,
    });
    const coverage = createCoverageTracker(taxonomy, harness.repository);
    const validator = createKnowledgePackageValidator(taxonomy);
    const knowledgePackage = harness.loader.load('architecture-foundations');

    taxonomy.domains[0].name = 'Mutated';
    taxonomy.domains.length = 0;

    assert.notStrictEqual(knowledge.getTaxonomy().domains[0].name, 'Mutated');
    assert.strictEqual(coverage.getReport().totalDefinedUnits, 751);
    assert.strictEqual(
      validator.validate(
        knowledgePackage,
        harness.repository,
        harness.loader.discover()
      ).valid,
      true
    );
  });

  it('reports progress from completed work units', () => {
    const harness = createFoundationHarness();
    const result = harness.installer.install('architecture-foundations');
    const percentages = result.progress.map((event) => event.percentage);

    assert.strictEqual(result.installed, true);
    assert.strictEqual(percentages.at(-1), 100);
    assert(
      percentages.every(
        (percentage, index) => index === 0 || percentage >= percentages[index - 1]
      )
    );
    assert.strictEqual(
      result.progress.at(-1)?.completedUnits,
      result.progress.at(-1)?.totalUnits
    );
  });

  it('returns defensive copies and excludes deprecated knowledge by default', () => {
    const brain = createBrainRegistry();
    const original = brain.knowledge.getRecordById(
      'architecture.foundation.modularity'
    );
    assert(original);
    original.name = 'Mutated';
    assert.strictEqual(
      brain.knowledge.getRecordById(original.id)?.name,
      'Modularity'
    );

    const bundled = createBundledKnowledgePackageSource();
    const deprecatedPackage = bundled.loadPackage('architecture-foundations');
    assert(deprecatedPackage);
    deprecatedPackage.records[0].status = 'deprecated';
    deprecatedPackage.manifest.checksum =
      calculateKnowledgePackageChecksum(deprecatedPackage);
    const mutable = createMutableSource(deprecatedPackage);
    const harness = createFoundationHarness(mutable.source);
    assert(harness.installer.install('architecture-foundations').installed);
    const knowledge = createKnowledge({
      repository: harness.repository,
      index: harness.index,
      relationshipIndex: harness.relationshipIndex,
      taxonomy: harness.loader.getTaxonomy(),
    });
    assert(
      knowledge
        .search({ text: 'software architecture' })
        .every((result) => result.record.status !== 'deprecated')
    );
    assert(
      knowledge
        .search({
          id: deprecatedPackage.records[0].id,
          statuses: ['deprecated'],
        })
        .some((result) => result.record.status === 'deprecated')
    );
  });

  it('preserves existing Brain Core interfaces while installing permanent knowledge', () => {
    const brain = createBrainRegistry();

    assert(brain.knowledge.getPrinciples().length > 0);
    assert.strictEqual(brain.knowledge.getSummary().permanentRecords, 20);
    assert.strictEqual(brain.knowledge.getInstalledPackages().length, 1);
    assert.strictEqual(typeof brain.memory.store, 'function');
    assert.strictEqual(typeof brain.context.set, 'function');
    assert.strictEqual(typeof brain.reasoning.reason, 'function');
  });
});
