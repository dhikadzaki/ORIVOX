import type { QualityAttribute, QualityAttributeScenario, UtilityTree, AttributeCategory, QAPriority, ScenarioStatus } from './types.js';
import { QUALITY_ATTRIBUTE_SCHEMA_VERSION, deterministicAttributeId, deterministicScenarioId, deterministicUtilityTreeId } from './types.js';

export interface QualityAttributeRepository {
  saveAttribute(attribute: QualityAttribute): Promise<void>;
  loadAttribute(attributeId: string): Promise<QualityAttribute | null>;
  listAttributes(projectId: string): Promise<readonly QualityAttribute[]>;
  saveScenario(scenario: QualityAttributeScenario): Promise<void>;
  loadScenario(scenarioId: string): Promise<QualityAttributeScenario | null>;
  listScenarios(projectId: string): Promise<readonly QualityAttributeScenario[]>;
  saveUtilityTree(tree: UtilityTree): Promise<void>;
  loadUtilityTree(treeId: string): Promise<UtilityTree | null>;
}

export type CreateAttributeInput = Readonly<{
  projectId: string;
  name: string;
  definition: string;
  category: AttributeCategory;
  source?: string;
  tags?: readonly string[];
  timestamp?: string;
}>;

export type CreateScenarioInput = Readonly<{
  projectId: string;
  attributeId: string;
  title: string;
  source: string;
  stimulus: string;
  environment: string;
  artifact: string;
  response: string;
  responseMeasure: string;
  priority?: QAPriority;
  status?: ScenarioStatus;
  tags?: readonly string[];
  timestamp?: string;
}>;

export interface QualityAttributeService {
  createAttribute(input: CreateAttributeInput): Promise<QualityAttribute>;
  createScenario(input: CreateScenarioInput): Promise<QualityAttributeScenario>;
  listScenarios(projectId: string): Promise<readonly QualityAttributeScenario[]>;
  getUtilityTree(projectId: string): Promise<UtilityTree | null>;
}

export const createQualityAttributeService = (
  repo: QualityAttributeRepository,
): QualityAttributeService => {
  const createAttribute = async (input: CreateAttributeInput): Promise<QualityAttribute> => {
    const timestamp = input.timestamp ?? new Date().toISOString();
    const attributeId = deterministicAttributeId(input.projectId, input.name);
    const attribute: QualityAttribute = Object.freeze({
      schemaVersion: QUALITY_ATTRIBUTE_SCHEMA_VERSION,
      attributeId,
      projectId: input.projectId,
      name: input.name.trim(),
      definition: input.definition.trim(),
      category: input.category,
      source: input.source,
      tags: input.tags ? Object.freeze([...input.tags]) : Object.freeze([]),
      version: 1,
      createdAt: timestamp,
      updatedAt: timestamp,
      metadata: Object.freeze({}),
    });
    await repo.saveAttribute(attribute);
    return attribute;
  };

  const createScenario = async (input: CreateScenarioInput): Promise<QualityAttributeScenario> => {
    const timestamp = input.timestamp ?? new Date().toISOString();
    const scenarioId = deterministicScenarioId(input.projectId, input.title);
    const scenario: QualityAttributeScenario = Object.freeze({
      schemaVersion: QUALITY_ATTRIBUTE_SCHEMA_VERSION,
      scenarioId,
      attributeId: input.attributeId,
      projectId: input.projectId,
      title: input.title.trim(),
      source: input.source.trim(),
      stimulus: input.stimulus.trim(),
      environment: input.environment.trim(),
      artifact: input.artifact.trim(),
      response: input.response.trim(),
      responseMeasure: input.responseMeasure.trim(),
      priority: input.priority ?? 'medium',
      status: input.status ?? 'draft',
      tags: input.tags ? Object.freeze([...input.tags]) : Object.freeze([]),
      version: 1,
      createdAt: timestamp,
      updatedAt: timestamp,
      metadata: Object.freeze({}),
    });
    await repo.saveScenario(scenario);
    return scenario;
  };

  const listScenarios = async (projectId: string): Promise<readonly QualityAttributeScenario[]> => {
    return repo.listScenarios(projectId);
  };

  const getUtilityTree = async (projectId: string): Promise<UtilityTree | null> => {
    const treeId = deterministicUtilityTreeId(projectId);
    return repo.loadUtilityTree(treeId);
  };

  return Object.freeze({
    createAttribute,
    createScenario,
    listScenarios,
    getUtilityTree,
  }) satisfies QualityAttributeService;
};
