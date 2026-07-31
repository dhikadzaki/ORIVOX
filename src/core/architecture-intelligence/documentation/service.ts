import type { DocArtifact, DocType, DocVersion, DocTemplate, OutputFormat, StaleDocumentationCheck } from './types.js';
import { DOCUMENTATION_SCHEMA_VERSION, deterministicDocumentId, deterministicVersionId, computeContentChecksum } from './types.js';

export interface DocumentationRepository {
  save(artifact: DocArtifact): Promise<void>;
  load(documentId: string): Promise<DocArtifact | null>;
  listByProject(projectId: string): Promise<readonly DocArtifact[]>;
  listByType(projectId: string, docType: DocType): Promise<readonly DocArtifact[]>;
  saveTemplate(template: DocTemplate): Promise<void>;
  loadTemplate(templateId: string): Promise<DocTemplate | null>;
  listTemplates(docType?: DocType): Promise<readonly DocTemplate[]>;
  delete(documentId: string): Promise<boolean>;
}

export type GenerateDocumentInput = Readonly<{
  projectId: string;
  docType: DocType;
  title: string;
  description: string;
  content: string;
  format?: OutputFormat;
  templateId?: string;
  createdBy: string;
  tags?: readonly string[];
  timestamp?: string;
}>;

export interface DocumentationService {
  generateDocument(input: GenerateDocumentInput): Promise<DocArtifact>;
  getDocument(documentId: string): Promise<DocArtifact | null>;
  addVersion(documentId: string, content: string, format: OutputFormat, createdBy: string, timestamp?: string): Promise<DocArtifact | null>;
  listByProject(projectId: string): Promise<readonly DocArtifact[]>;
  listByType(projectId: string, docType: DocType): Promise<readonly DocArtifact[]>;
  checkStale(documentId: string, expectedChecksum: string): Promise<StaleDocumentationCheck>;
}

export const createDocumentationService = (
  repo: DocumentationRepository,
): DocumentationService => {
  const generateDocument = async (input: GenerateDocumentInput): Promise<DocArtifact> => {
    const timestamp = input.timestamp ?? new Date().toISOString();
    const existing = await repo.listByProject(input.projectId);
    const index = existing.length + 1;
    const documentId = deterministicDocumentId(input.projectId, input.docType, index);
    const checksum = computeContentChecksum(input.content);
    const versionId = deterministicVersionId(documentId, 1);
    const version: DocVersion = Object.freeze({
      versionId,
      documentId,
      version: 1,
      content: input.content,
      format: input.format ?? 'markdown',
      checksum,
      createdBy: input.createdBy,
      createdAt: timestamp,
      metadata: Object.freeze({}),
    });
    const artifact: DocArtifact = Object.freeze({
      schemaVersion: DOCUMENTATION_SCHEMA_VERSION,
      documentId,
      projectId: input.projectId,
      docType: input.docType,
      title: input.title.trim(),
      description: input.description.trim(),
      templateId: input.templateId,
      currentVersion: 1,
      versions: Object.freeze([version]),
      tags: input.tags ? Object.freeze([...input.tags]) : Object.freeze([]),
      createdAt: timestamp,
      updatedAt: timestamp,
      metadata: Object.freeze({}),
    });
    await repo.save(artifact);
    return artifact;
  };

  const getDocument = async (documentId: string): Promise<DocArtifact | null> => {
    return repo.load(documentId);
  };

  const addVersion = async (
    documentId: string,
    content: string,
    format: OutputFormat,
    createdBy: string,
    timestamp?: string,
  ): Promise<DocArtifact | null> => {
    const artifact = await repo.load(documentId);
    if (!artifact) return null;
    const t = timestamp ?? new Date().toISOString();
    const newVersionNumber = artifact.currentVersion + 1;
    const checksum = computeContentChecksum(content);
    const versionId = deterministicVersionId(documentId, newVersionNumber);
    const version: DocVersion = Object.freeze({
      versionId,
      documentId,
      version: newVersionNumber,
      content,
      format,
      checksum,
      createdBy,
      createdAt: t,
      metadata: Object.freeze({}),
    });
    const updated: DocArtifact = Object.freeze({
      ...artifact,
      currentVersion: newVersionNumber,
      versions: Object.freeze([...artifact.versions, version]),
      updatedAt: t,
    });
    await repo.save(updated);
    return updated;
  };

  const listByProject = async (projectId: string): Promise<readonly DocArtifact[]> => {
    return repo.listByProject(projectId);
  };

  const listByType = async (projectId: string, docType: DocType): Promise<readonly DocArtifact[]> => {
    return repo.listByType(projectId, docType);
  };

  const checkStale = async (documentId: string, expectedChecksum: string): Promise<StaleDocumentationCheck> => {
    const artifact = await repo.load(documentId);
    if (!artifact) {
      return Object.freeze({
        documentId,
        isStale: true,
        currentChecksum: '',
        expectedChecksum,
        reason: 'document not found',
        checkedAt: new Date().toISOString(),
      });
    }
    const latestVersion = artifact.versions[artifact.versions.length - 1];
    const currentChecksum = latestVersion?.checksum ?? '';
    return Object.freeze({
      documentId,
      isStale: currentChecksum !== expectedChecksum,
      currentChecksum,
      expectedChecksum,
      reason: currentChecksum !== expectedChecksum ? 'checksum mismatch' : undefined,
      checkedAt: new Date().toISOString(),
    });
  };

  return Object.freeze({
    generateDocument,
    getDocument,
    addVersion,
    listByProject,
    listByType,
    checkStale,
  }) satisfies DocumentationService;
};
