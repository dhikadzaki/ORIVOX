import {
  CoverageStatus,
  KnowledgeCoverageReport,
  KnowledgeStatus,
  KnowledgeTaxonomy,
} from '../domain/index.js';
import { KnowledgeRepository } from '../ports/index.js';
import { deepFreeze } from '../../../deep-freeze.js';

export interface CoverageTracker {
  getReport(): KnowledgeCoverageReport;
}

export const createCoverageTracker = (
  taxonomy: KnowledgeTaxonomy,
  repository: KnowledgeRepository,
  currentDate: () => string = () => new Date().toISOString().slice(0, 10)
): CoverageTracker => {
  const stableTaxonomy: KnowledgeTaxonomy = structuredClone(taxonomy);
  deepFreeze(stableTaxonomy);
  return {
    getReport: () => {
    const records = repository.getAllRecords();
    const domains = stableTaxonomy.domains.map((domain) => {
      const unitIds = new Set(domain.units.map((unit) => unit.id));
      const domainRecords = records.filter((record) =>
        record.taxonomyIds.some((id) => unitIds.has(id))
      );
      const coveredUnits = new Set(
        domainRecords.flatMap((record) =>
          record.taxonomyIds.filter((id) => unitIds.has(id))
        )
      ).size;
      const recordStatuses: Partial<Record<KnowledgeStatus, number>> = {};
      for (const record of domainRecords) {
        recordStatuses[record.status] = (recordStatuses[record.status] ?? 0) + 1;
      }

      let status: CoverageStatus = 'in-progress';
      if (coveredUnits === 0) status = 'not-started';
      else if (
        domainRecords.length > 0 &&
        domainRecords.every((record) => record.status === 'deprecated')
      ) {
        status = 'deprecated';
      } else if (
        domainRecords.some(
          (record) =>
            record.status === 'needs-review' || record.status === 'disputed'
        )
      ) {
        status = 'needs-review';
      } else if (
        coveredUnits === domain.units.length &&
        domainRecords.every((record) => record.status === 'verified')
      ) {
        status = 'verified';
      }

      return {
        domainId: domain.id,
        name: domain.name,
        definedUnits: domain.units.length,
        coveredUnits,
        percentage:
          domain.units.length === 0
            ? 0
            : Math.round((coveredUnits / domain.units.length) * 100),
        status,
        recordStatuses,
      };
    });
    const totalDefinedUnits = domains.reduce(
      (sum, domain) => sum + domain.definedUnits,
      0
    );
    const totalCoveredUnits = domains.reduce(
      (sum, domain) => sum + domain.coveredUnits,
      0
    );

    return {
      taxonomyVersion: stableTaxonomy.version,
      generatedAt: currentDate(),
      totalDefinedUnits,
      totalCoveredUnits,
      percentage:
        totalDefinedUnits === 0
          ? 0
          : Math.round((totalCoveredUnits / totalDefinedUnits) * 100),
      domains,
    };
    },
  };
};
