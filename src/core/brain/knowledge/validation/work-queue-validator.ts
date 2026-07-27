import {
  KnowledgeTaxonomy,
  KnowledgeValidationIssue,
  KnowledgeValidationResult,
  KnowledgeWorkQueue,
} from '../domain/index.js';
import { parseSemanticVersion } from '../services/knowledge-version.js';
import {
  addIssue,
  isIsoDate,
  isNonEmptyString,
  isObjectRecord,
  isStringArray,
  validateKnownKeys,
} from './validation-helpers.js';

export const validateKnowledgeWorkQueue = (
  value: unknown,
  taxonomy: KnowledgeTaxonomy
): KnowledgeValidationResult => {
  const issues: KnowledgeValidationIssue[] = [];
  if (!isObjectRecord(value)) {
    addIssue(
      issues,
      'WORK_QUEUE_INVALID',
      'workQueue',
      'Work queue must be an object.'
    );
    return { valid: false, issues };
  }
  validateKnownKeys(
    value,
    ['version', 'reviewedAt', 'entries'],
    'workQueue',
    issues
  );
  const workQueue = value as unknown as KnowledgeWorkQueue;
  if (!parseSemanticVersion(workQueue.version)) {
    addIssue(
      issues,
      'WORK_QUEUE_VERSION_INVALID',
      'workQueue.version',
      'Work queue version must use major.minor.patch.'
    );
  }
  if (!isIsoDate(workQueue.reviewedAt)) {
    addIssue(
      issues,
      'WORK_QUEUE_REVIEW_DATE_INVALID',
      'workQueue.reviewedAt',
      'Work queue reviewedAt must be YYYY-MM-DD.'
    );
  }
  if (workQueue.version !== taxonomy.version) {
    addIssue(
      issues,
      'WORK_QUEUE_TAXONOMY_VERSION_MISMATCH',
      'workQueue.version',
      `Work queue version '${String(workQueue.version)}' must match taxonomy '${String(taxonomy.version)}'.`
    );
  }

  const entriesByPackage = new Map<string, number>();
  const unitsByPackage = new Map<string, Set<string>>();
  for (const domain of (
    Array.isArray(taxonomy.domains) ? taxonomy.domains : []
  ).filter(isObjectRecord)) {
    if (!isNonEmptyString(domain.packageId)) continue;
    const units = unitsByPackage.get(domain.packageId) ?? new Set<string>();
    for (const unit of (
      Array.isArray(domain.units) ? domain.units : []
    ).filter(isObjectRecord)) {
      if (isNonEmptyString(unit.id)) units.add(unit.id);
    }
    unitsByPackage.set(domain.packageId, units);
  }
  if (!Array.isArray(workQueue.entries)) {
    addIssue(
      issues,
      'WORK_QUEUE_ENTRIES_INVALID',
      'workQueue.entries',
      'Work queue entries must be an array.'
    );
    return { valid: false, issues };
  }
  workQueue.entries.forEach((entry, entryIndex) => {
    if (!isObjectRecord(entry)) {
      addIssue(
        issues,
        'WORK_QUEUE_ENTRY_INVALID',
        `workQueue.entries[${entryIndex}]`,
        'Work queue entries must be objects.'
      );
      return;
    }
    validateKnownKeys(
      entry,
      ['packageId', 'status', 'unitIds'],
      `workQueue.entries[${entryIndex}]`,
      issues
    );
    if (!isNonEmptyString(entry.packageId)) {
      addIssue(
        issues,
        'WORK_QUEUE_PACKAGE_REQUIRED',
        `workQueue.entries[${entryIndex}].packageId`,
        'Work queue packageId is required.'
      );
      return;
    }
    entriesByPackage.set(
      entry.packageId,
      (entriesByPackage.get(entry.packageId) ?? 0) + 1
    );
    const expectedUnits = unitsByPackage.get(entry.packageId);
    if (!expectedUnits) {
      addIssue(
        issues,
        'WORK_QUEUE_PACKAGE_UNKNOWN',
        `workQueue.entries[${entryIndex}].packageId`,
        `Package '${entry.packageId}' has no taxonomy domain.`
      );
      return;
    }
    if (!['not-started', 'in-progress', 'needs-review'].includes(entry.status)) {
      addIssue(
        issues,
        'WORK_QUEUE_STATUS_INVALID',
        `workQueue.entries[${entryIndex}].status`,
        `Unsupported work queue status '${String(entry.status)}'.`
      );
    }
    if (!isStringArray(entry.unitIds) || entry.unitIds.length === 0) {
      addIssue(
        issues,
        'WORK_QUEUE_UNITS_INVALID',
        `workQueue.entries[${entryIndex}].unitIds`,
        'Work queue entries require concrete unit IDs.'
      );
      return;
    }
    if (new Set(entry.unitIds).size !== entry.unitIds.length) {
      addIssue(
        issues,
        'WORK_QUEUE_UNIT_DUPLICATE',
        `workQueue.entries[${entryIndex}].unitIds`,
        'Work queue unit IDs must be unique.'
      );
    }
    for (const unitId of entry.unitIds) {
      if (!expectedUnits.has(unitId)) {
        addIssue(
          issues,
          'WORK_QUEUE_UNIT_UNKNOWN',
          `workQueue.entries[${entryIndex}].unitIds`,
          `Unit '${unitId}' does not belong to package '${entry.packageId}'.`
        );
      }
    }
    if (entry.status === 'not-started') {
      const queuedUnits = new Set(entry.unitIds);
      for (const expectedUnit of expectedUnits) {
        if (!queuedUnits.has(expectedUnit)) {
          addIssue(
            issues,
            'WORK_QUEUE_UNIT_MISSING',
            `workQueue.entries[${entryIndex}].unitIds`,
            `Not-started package '${entry.packageId}' is missing unit '${expectedUnit}'.`
          );
        }
      }
    }
  });

  for (const packageId of unitsByPackage.keys()) {
    if (packageId === 'architecture-foundations') continue;
    const count = entriesByPackage.get(packageId) ?? 0;
    if (count !== 1) {
      addIssue(
        issues,
        'WORK_QUEUE_ENTRY_COUNT_INVALID',
        `workQueue.entries.${packageId}`,
        `Package '${packageId}' requires exactly one work queue entry.`
      );
    }
  }

  return { valid: issues.length === 0, issues };
};
