import {
  KnowledgeValidationResult,
  PackageInstallResult,
  PackageInstallStage,
  PackageProgressEvent,
} from '../domain/index.js';
import { KnowledgeIndex } from '../indexing/index.js';
import { MutableKnowledgeRepository } from '../ports/index.js';
import { RelationshipIndex } from '../relationships/index.js';
import type { KnowledgePackageValidator } from '../validation/package-validator.js';
import { KnowledgeLoader } from './knowledge-loader.js';

export interface KnowledgePackageInstaller {
  install(
    packageId: string,
    onProgress?: (event: PackageProgressEvent) => void
  ): PackageInstallResult;
}

const failedResult = (
  packageId: string,
  version: string,
  errors: string[],
  progress: PackageProgressEvent[] = [],
  upgraded = false
): PackageInstallResult => ({
  packageId,
  version,
  installed: false,
  upgraded,
  recordsInstalled: 0,
  relationshipsInstalled: 0,
  progress,
  errors,
});

const sameIds = (left: string[], right: string[]): boolean => {
  if (left.length !== right.length) return false;
  const sortedLeft = [...left].sort();
  const sortedRight = [...right].sort();
  return sortedLeft.every((id, index) => id === sortedRight[index]);
};

export const createKnowledgePackageInstaller = (options: {
  loader: KnowledgeLoader;
  validator: KnowledgePackageValidator;
  repository: MutableKnowledgeRepository;
  index: KnowledgeIndex;
  relationshipIndex: RelationshipIndex;
}): KnowledgePackageInstaller => {
  let installing = false;

  return {
    install: (packageId, onProgress) => {
      if (installing) {
        return failedResult(packageId, 'unknown', [
          'PACKAGE_INSTALL_IN_PROGRESS: package installation is not reentrant.',
        ]);
      }
      installing = true;

      try {
        let knowledgePackage;
        try {
          knowledgePackage = options.loader.load(packageId);
        } catch (error) {
          return failedResult(packageId, 'unknown', [
            error instanceof Error ? error.message : String(error),
          ]);
        }

        const version =
          typeof knowledgePackage.manifest?.version === 'string'
            ? knowledgePackage.manifest.version
            : 'unknown';
        if (knowledgePackage.manifest?.id !== packageId) {
          return failedResult(packageId, version, [
            `PACKAGE_ID_MISMATCH: requested '${packageId}', loaded '${String(knowledgePackage.manifest?.id)}'.`,
          ]);
        }

        let validation: KnowledgeValidationResult;
        try {
          validation = options.validator.validate(
            knowledgePackage,
            options.repository,
            options.loader.discover()
          );
        } catch (error) {
          return failedResult(packageId, version, [
            error instanceof Error ? error.message : String(error),
          ]);
        }
        if (!validation.valid) {
          return failedResult(
            packageId,
            version,
            validation.issues.map(
              (issue) => `${issue.code} at ${issue.path}: ${issue.message}`
            )
          );
        }

        const { manifest, records, relationships, sources } = knowledgePackage;
        const existing = options.repository.getInstalledPackage(packageId);
        const totalUnits =
          6 + sources.length + records.length * 3 + relationships.length * 2;
        let completedUnits = 0;
        const progress: PackageProgressEvent[] = [];
        const advance = (
          stage: PackageInstallStage,
          units: number,
          message: string
        ): void => {
          completedUnits += units;
          const event: PackageProgressEvent = {
            stage,
            completedUnits,
            totalUnits,
            percentage: Math.min(
              100,
              Math.floor((completedUnits / totalUnits) * 100)
            ),
            message,
          };
          progress.push(event);
          try {
            onProgress?.(Object.freeze(structuredClone(event)));
          } catch {
            // Observers cannot alter package installation state.
          }
        };

        advance('manifest-validation', 1, 'Manifest validated.');
        advance(
          'dependency-validation',
          1,
          `${manifest.dependencies.length} dependencies validated.`
        );
        advance(
          'record-validation',
          sources.length + records.length,
          `${sources.length} sources and ${records.length} records validated.`
        );
        advance(
          'relationship-validation',
          relationships.length,
          `${relationships.length} relationships validated.`
        );
        advance('duplicate-detection', 1, 'Duplicate IDs checked.');

        const snapshot = options.repository.createSnapshot();
        try {
          options.repository.installPackage(knowledgePackage);
          advance(
            'record-installation',
            records.length,
            `${records.length} records installed.`
          );
          advance(
            'relationship-installation',
            relationships.length,
            `${relationships.length} relationships installed.`
          );

          const allRecords = options.repository.getAllRecords();
          const allRelationships = options.repository.getAllRelationships();
          options.index.rebuild(allRecords);
          options.relationshipIndex.rebuild(allRecords, allRelationships);
          advance('indexing', records.length, `${records.length} records indexed.`);

          if (
            !sameIds(
              options.index.getRecordIds(),
              allRecords.map((record) => record.id)
            ) ||
            !sameIds(
              options.relationshipIndex.getRelationshipIds(),
              allRelationships.map((relationship) => relationship.id)
            )
          ) {
            throw new Error('Registry and knowledge indexes are inconsistent.');
          }
          advance('integrity-check', 1, 'Registry and index integrity checked.');
        } catch (error) {
          options.repository.restoreSnapshot(snapshot);
          const restoredRecords = options.repository.getAllRecords();
          const restoredRelationships = options.repository.getAllRelationships();
          let failure: unknown = error;
          try {
            options.index.rebuild(restoredRecords);
            options.relationshipIndex.rebuild(
              restoredRecords,
              restoredRelationships
            );
          } catch (rollbackError) {
            failure = new AggregateError(
              [error, rollbackError],
              'Package installation and index rollback both failed.'
            );
          }
          return failedResult(
            packageId,
            manifest.version,
            [failure instanceof Error ? failure.message : String(failure)],
            progress,
            Boolean(existing)
          );
        }

        advance('registry-update', 1, `Package ${packageId} registered.`);
        advance('ready', 1, `Package ${packageId}@${manifest.version} is ready.`);
        return {
          packageId,
          version: manifest.version,
          installed: true,
          upgraded: Boolean(existing),
          recordsInstalled: records.length,
          relationshipsInstalled: relationships.length,
          progress,
          errors: [],
        };
      } finally {
        installing = false;
      }
    },
  };
};
