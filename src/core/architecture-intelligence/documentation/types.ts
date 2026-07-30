export const DOCUMENTATION_SCHEMA_VERSION = '1.0';

export type DocType =
  | 'architecture_overview'
  | 'c4_context'
  | 'c4_container'
  | 'c4_component'
  | 'sequence'
  | 'deployment'
  | 'data_flow'
  | 'security'
  | 'adr'
  | 'risk_register'
  | 'technology_matrix'
  | 'traceability_matrix'
  | 'quality_report'
  | 'decision_report';

export const DOC_TYPES = Object.freeze([
  'architecture_overview',
  'c4_context',
  'c4_container',
  'c4_component',
  'sequence',
  'deployment',
  'data_flow',
  'security',
  'adr',
  'risk_register',
  'technology_matrix',
  'traceability_matrix',
  'quality_report',
  'decision_report',
] as const satisfies readonly DocType[]);

export const isDocType = (value: unknown): value is DocType =>
  typeof value === 'string' && DOC_TYPES.includes(value as DocType);

export type OutputFormat = 'markdown' | 'json' | 'mermaid';

export const OUTPUT_FORMATS = Object.freeze([
  'markdown',
  'json',
  'mermaid',
] as const satisfies readonly OutputFormat[]);

export type DocTemplate = Readonly<{
  templateId: string;
  name: string;
  docType: DocType;
  description: string;
  sections: readonly string[];
  format: OutputFormat;
  variables: readonly string[];
  version: number;
  createdAt: string;
  updatedAt: string;
}>;

export type DocVersion = Readonly<{
  versionId: string;
  documentId: string;
  version: number;
  content: string;
  format: OutputFormat;
  checksum: string;
  createdBy: string;
  createdAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type DocArtifact = Readonly<{
  schemaVersion: typeof DOCUMENTATION_SCHEMA_VERSION;
  documentId: string;
  projectId: string;
  docType: DocType;
  title: string;
  description: string;
  templateId?: string;
  currentVersion: number;
  versions: readonly DocVersion[];
  tags: readonly string[];
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type C4Representation = Readonly<{
  documentId: string;
  level: 'context' | 'container' | 'component';
  elements: readonly C4Element[];
  relationships: readonly C4Relationship[];
}>;

export type C4Element = Readonly<{
  id: string;
  name: string;
  type: 'person' | 'software_system' | 'container' | 'component';
  description: string;
  technology?: string;
  tags: readonly string[];
}>;

export type C4Relationship = Readonly<{
  sourceId: string;
  targetId: string;
  label: string;
  technology?: string;
}>;

export type SequenceRepresentation = Readonly<{
  documentId: string;
  participants: readonly string[];
  interactions: readonly SequenceInteraction[];
}>;

export type SequenceInteraction = Readonly<{
  from: string;
  to: string;
  action: string;
  description: string;
}>;

export type DeploymentRepresentation = Readonly<{
  documentId: string;
  nodes: readonly DeploymentNode[];
  connections: readonly DeploymentConnection[];
}>;

export type DeploymentNode = Readonly<{
  id: string;
  name: string;
  type: string;
  technology: string;
  properties: Readonly<Record<string, string>>;
}>;

export type DeploymentConnection = Readonly<{
  sourceId: string;
  targetId: string;
  protocol: string;
  port?: number;
}>;

export type TraceabilityMatrix = Readonly<{
  documentId: string;
  projectId: string;
  entries: readonly TraceabilityEntry[];
}>;

export type TraceabilityEntry = Readonly<{
  requirementId: string;
  artifactId?: string;
  decisionId?: string;
  blueprintId?: string;
  implementationTaskId?: string;
  testCaseId?: string;
  coverage: number;
}>;

export type CoverageReport = Readonly<{
  documentId: string;
  projectId: string;
  totalRequirements: number;
  covered: number;
  uncovered: readonly string[];
  coveragePercent: number;
  generatedAt: string;
}>;

export type StaleDocumentationCheck = Readonly<{
  documentId: string;
  isStale: boolean;
  currentChecksum: string;
  expectedChecksum: string;
  reason?: string;
  checkedAt: string;
}>;

const sanitizeSegment = (value: string): string => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '.').replace(/^\.+|\.+$/gu, '');
  return normalized.length > 0 ? normalized : 'ref';
};

export const deterministicDocumentId = (projectId: string, docType: DocType, index: number): string =>
  `doc.${sanitizeSegment(projectId)}.${sanitizeSegment(docType)}.${index.toString().padStart(4, '0')}`;

export const deterministicTemplateId = (name: string): string =>
  `doc.template.${sanitizeSegment(name)}`;

export const deterministicVersionId = (documentId: string, version: number): string =>
  `doc.version.${sanitizeSegment(documentId)}.v${version.toString().padStart(4, '0')}`;

export const computeContentChecksum = (content: string): string => {
  let hash = 0;
  for (let i = 0; i < content.length; i++) {
    const chr = content.charCodeAt(i);
    hash = ((hash << 5) - hash) + chr;
    hash |= 0;
  }
  return `chk-${Math.abs(hash).toString(36).padStart(8, '0')}`;
};
