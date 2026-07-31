export const QUALITY_ATTRIBUTE_SCHEMA_VERSION = '1.0';

export type AttributeCategory =
  | 'availability'
  | 'security'
  | 'scalability'
  | 'performance'
  | 'maintainability'
  | 'reliability'
  | 'interoperability'
  | 'usability'
  | 'auditability'
  | 'recoverability'
  | 'deployability'
  | 'testability';

export const ATTRIBUTE_CATEGORIES = Object.freeze([
  'availability', 'security', 'scalability', 'performance', 'maintainability',
  'reliability', 'interoperability', 'usability', 'auditability', 'recoverability',
  'deployability', 'testability',
] as const satisfies readonly AttributeCategory[]);

export const isAttributeCategory = (value: unknown): value is AttributeCategory =>
  typeof value === 'string' && ATTRIBUTE_CATEGORIES.includes(value as AttributeCategory);

export type ScenarioStatus = 'draft' | 'refined' | 'validated' | 'prioritized' | 'accepted' | 'archived';
export type QAPriority = 'critical' | 'high' | 'medium' | 'low' | 'nice_to_have';

export const SCENARIO_STATUSES = Object.freeze([
  'draft', 'refined', 'validated', 'prioritized', 'accepted', 'archived',
] as const satisfies readonly ScenarioStatus[]);

export const PRIORITY_LEVELS = Object.freeze([
  'critical', 'high', 'medium', 'low', 'nice_to_have',
] as const satisfies readonly QAPriority[]);

export const isScenarioStatus = (value: unknown): value is ScenarioStatus =>
  typeof value === 'string' && SCENARIO_STATUSES.includes(value as ScenarioStatus);

export type QualityAttribute = Readonly<{
  schemaVersion: typeof QUALITY_ATTRIBUTE_SCHEMA_VERSION;
  attributeId: string;
  projectId: string;
  name: string;
  definition: string;
  category: AttributeCategory;
  source?: string;
  tags: readonly string[];
  version: number;
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type QualityAttributeScenario = Readonly<{
  schemaVersion: typeof QUALITY_ATTRIBUTE_SCHEMA_VERSION;
  scenarioId: string;
  attributeId: string;
  projectId: string;
  title: string;
  source: string;
  stimulus: string;
  environment: string;
  artifact: string;
  response: string;
  responseMeasure: string;
  priority: QAPriority;
  status: ScenarioStatus;
  tags: readonly string[];
  version: number;
  createdAt: string;
  updatedAt: string;
  metadata: Readonly<Record<string, string | number | boolean | null>>;
}>;

export type UtilityTreeNode = Readonly<{
  nodeId: string;
  label: string;
  category?: AttributeCategory;
  attributes: readonly string[];
  children: readonly UtilityTreeNode[];
}>;

export type UtilityTree = Readonly<{
  treeId: string;
  projectId: string;
  root: UtilityTreeNode;
  version: number;
  createdAt: string;
  updatedAt: string;
}>;

export type SensitivityPoint = Readonly<{
  pointId: string;
  projectId: string;
  attribute: string;
  parameter: string;
  description: string;
  impact: string;
  variation: string;
}>;

export type TradeoffPoint = Readonly<{
  pointId: string;
  projectId: string;
  attributeA: string;
  attributeB: string;
  description: string;
  tradeoff: string;
  recommendation?: string;
}>;

const sanitizeSegment = (value: string): string => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '.').replace(/^\.+|\.+$/gu, '');
  return normalized.length > 0 ? normalized : 'ref';
};

export const deterministicAttributeId = (projectId: string, name: string): string =>
  `qa.attr.${sanitizeSegment(projectId)}.${sanitizeSegment(name)}`;

export const deterministicScenarioId = (projectId: string, title: string): string =>
  `qa.scenario.${sanitizeSegment(projectId)}.${sanitizeSegment(title)}`;

export const deterministicSensitivityPointId = (projectId: string, index: number): string =>
  `qa.sensitivity.${sanitizeSegment(projectId)}.${index.toString().padStart(3, '0')}`;

export const deterministicTradeoffPointId = (projectId: string, index: number): string =>
  `qa.tradeoff.${sanitizeSegment(projectId)}.${index.toString().padStart(3, '0')}`;

export const deterministicUtilityTreeId = (projectId: string): string =>
  `qa.utilitytree.${sanitizeSegment(projectId)}`;
