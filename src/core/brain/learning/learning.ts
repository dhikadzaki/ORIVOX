import { LearningCandidate, LearningResult, MemoryEntry } from '../brain.types.js';
import {
  Knowledge,
  KnowledgePackageInstaller,
  PackageInstallResult,
  PackageProgressEvent,
} from '../knowledge/index.js';
import { Memory, createMemoryEntry } from '../memory/index.js';

export interface Learning {
  propose(candidate: LearningCandidate): LearningResult;
  installPackage(
    packageId: string,
    onProgress?: (event: PackageProgressEvent) => void
  ): PackageInstallResult;
}

export const createLearning = (
  knowledge: Knowledge,
  memory: Memory,
  packageInstaller?: KnowledgePackageInstaller
): Learning => {
  const knownContents = new Set<string>();
  let knownRevision = -1;
  const normalizeContent = (content: string): string =>
    content.normalize('NFKC').trim().toLowerCase();
  const addKnownContent = (content: string): void => {
    const normalized = normalizeContent(content);
    if (normalized.length > 0) knownContents.add(normalized);
  };
  const addKnownValues = (value: unknown): void => {
    if (typeof value === 'string') {
      addKnownContent(value);
    } else if (Array.isArray(value)) {
      value.forEach(addKnownValues);
    } else if (typeof value === 'object' && value !== null) {
      Object.values(value).forEach(addKnownValues);
    }
  };

  const loadKnownContents = () => {
    knownContents.clear();
    for (const principle of knowledge.getPrinciples()) {
      addKnownValues(principle);
    }
    for (const pattern of knowledge.getPatterns()) {
      addKnownValues(pattern);
    }
    for (const style of knowledge.getStyles()) {
      addKnownValues(style);
    }
    for (const standard of knowledge.getStandards()) {
      addKnownValues(standard);
    }
    for (const quality of knowledge.getQualityAttributes()) {
      addKnownValues(quality);
    }
    for (const tech of knowledge.getTechnologies()) {
      addKnownValues(tech);
    }
    for (const record of knowledge.getAllRecords()) {
      addKnownValues([
        record.id,
        record.name,
        record.summary,
        record.description,
        ...record.tags,
        ...record.contexts,
        ...record.forces,
        ...record.benefits,
        ...record.liabilities,
        ...record.risks,
        ...record.contraindications,
        ...record.alternatives,
        ...record.qualityAttributes,
        record.qualityAttributeScenarios,
        record.technologyProfile,
        record.domainProfile,
        record.sources.map((source) => source.supportedClaims),
        ...record.disagreements,
      ]);
    }
    knownRevision = knowledge.getRevision();
  };

  loadKnownContents();

  return {
    propose: (candidate: LearningCandidate): LearningResult => {
      const candidateText = normalizeContent(candidate.content);
      if (candidateText.length === 0) {
        return {
          approved: false,
          storedInMemory: false,
          reason: 'Candidate content must not be blank.',
        };
      }

      if (knownRevision !== knowledge.getRevision()) loadKnownContents();
      const existing = memory.hasContent(candidateText);
      const duplicate = knownContents.has(candidateText);

      if (existing) {
        return {
          approved: false,
          storedInMemory: false,
          reason: 'Candidate already exists in memory.',
        };
      }

      if (duplicate) {
        return {
          approved: false,
          storedInMemory: false,
          reason: 'Candidate duplicates existing knowledge.',
        };
      }

      const entry: MemoryEntry = createMemoryEntry(
        candidate.category,
        candidate.content,
        candidate.tags
      );
      memory.store(entry);

      return {
        approved: true,
        storedInMemory: true,
        reason: 'Candidate validated and stored in memory for future approval.',
      };
    },
    installPackage: (packageId, onProgress): PackageInstallResult => {
      if (!packageInstaller) {
        return {
          packageId,
          version: 'unknown',
          installed: false,
          upgraded: false,
          recordsInstalled: 0,
          relationshipsInstalled: 0,
          progress: [],
          errors: ['No knowledge package installer is configured.'],
        };
      }
      const result = packageInstaller.install(packageId, onProgress);
      if (result.installed) loadKnownContents();
      return result;
    },
  };
};
