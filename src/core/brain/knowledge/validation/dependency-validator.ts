import {
  KnowledgePackageManifest,
  KnowledgeValidationIssue,
  KnowledgeValidationResult,
} from '../domain/index.js';
import { KnowledgeRepository } from '../ports/index.js';
import { satisfiesVersionRange } from '../services/knowledge-version.js';
import {
  addIssue,
  isNonEmptyString,
  isObjectRecord,
} from './validation-helpers.js';

export const validatePackageDependencyGraph = (
  manifests: KnowledgePackageManifest[]
): KnowledgeValidationResult => {
  const issues: KnowledgeValidationIssue[] = [];
  const byId = new Map<string, KnowledgePackageManifest>();
  for (const manifest of manifests) {
    if (!isObjectRecord(manifest) || !isNonEmptyString(manifest.id)) continue;
    if (byId.has(manifest.id)) {
      addIssue(
        issues,
        'DUPLICATE_PACKAGE_MANIFEST',
        `manifests.${manifest.id}`,
        `Package manifest '${manifest.id}' is duplicated.`
      );
    }
    byId.set(manifest.id, manifest);
  }

  const visiting = new Set<string>();
  const visited = new Set<string>();
  const visit = (packageId: string, path: string[]): void => {
    if (visiting.has(packageId)) {
      addIssue(
        issues,
        'CIRCULAR_PACKAGE_DEPENDENCY',
        `manifests.${packageId}.dependencies`,
        `Circular dependency detected: ${[...path, packageId].join(' -> ')}.`
      );
      return;
    }
    if (visited.has(packageId)) return;

    const manifest = byId.get(packageId);
    if (!manifest) return;
    visiting.add(packageId);
    const dependencies = Array.isArray(manifest.dependencies)
      ? manifest.dependencies
      : [];
    for (const dependency of dependencies) {
      if (!isObjectRecord(dependency) || !isNonEmptyString(dependency.id)) {
        continue;
      }
      if (!byId.has(dependency.id)) {
        addIssue(
          issues,
          'PACKAGE_DEPENDENCY_MANIFEST_MISSING',
          `manifests.${packageId}.dependencies`,
          `Dependency manifest '${dependency.id}' was not discovered.`
        );
        continue;
      }
      visit(dependency.id, [...path, packageId]);
    }
    visiting.delete(packageId);
    visited.add(packageId);
  };

  for (const packageId of byId.keys()) visit(packageId, []);
  return { valid: issues.length === 0, issues };
};

export const validateInstalledDependencies = (
  manifest: KnowledgePackageManifest,
  repository: KnowledgeRepository
): KnowledgeValidationResult => {
  const issues: KnowledgeValidationIssue[] = [];
  const dependencies = Array.isArray(manifest.dependencies)
    ? manifest.dependencies
    : [];
  for (const dependency of dependencies) {
    if (
      !isObjectRecord(dependency) ||
      !isNonEmptyString(dependency.id) ||
      !isNonEmptyString(dependency.versionRange)
    ) {
      continue;
    }
    const installed = repository.getInstalledPackage(dependency.id);
    if (!installed) {
      addIssue(
        issues,
        'PACKAGE_DEPENDENCY_MISSING',
        `manifest.dependencies.${dependency.id}`,
        `Install '${dependency.id}' before '${manifest.id}'.`
      );
      continue;
    }
    if (!satisfiesVersionRange(installed.version, dependency.versionRange)) {
      addIssue(
        issues,
        'PACKAGE_DEPENDENCY_VERSION_MISMATCH',
        `manifest.dependencies.${dependency.id}`,
        `Installed ${dependency.id}@${installed.version} does not satisfy ${dependency.versionRange}.`
      );
    }
  }
  return { valid: issues.length === 0, issues };
};

export const validateInstalledDependents = (
  manifest: KnowledgePackageManifest,
  repository: KnowledgeRepository
): KnowledgeValidationResult => {
  const issues: KnowledgeValidationIssue[] = [];
  for (const dependent of repository.getInstalledPackages()) {
    if (dependent.id === manifest.id || !Array.isArray(dependent.dependencies)) {
      continue;
    }
    for (const dependency of dependent.dependencies) {
      if (
        dependency.id === manifest.id &&
        !satisfiesVersionRange(manifest.version, dependency.versionRange)
      ) {
        addIssue(
          issues,
          'PACKAGE_DEPENDENT_VERSION_MISMATCH',
          `installedPackages.${dependent.id}.dependencies.${manifest.id}`,
          `${dependent.id}@${dependent.version} requires ${manifest.id}@${dependency.versionRange}; ${manifest.version} is incompatible.`
        );
      }
    }
  }
  return { valid: issues.length === 0, issues };
};
