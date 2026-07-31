import type {
  SecurityArchModel, Asset, Actor, Threat, ThreatSeverity, ThreatLikelihood,
  Mitigation, SecurityControl,
  ControlStatus, SecurityDataClassification,
} from './types.js';
import { SECURITY_ARCH_SCHEMA_VERSION, deterministicSecurityModelId, deterministicThreatId, deterministicMitigationId } from './types.js';

export interface SecurityArchRepository {
  save(model: SecurityArchModel): Promise<void>;
  load(modelId: string): Promise<SecurityArchModel | null>;
  listByProject(projectId: string): Promise<readonly SecurityArchModel[]>;
  delete(modelId: string): Promise<boolean>;
}

export type CreateSecurityModelInput = Readonly<{
  projectId: string;
  dataClassification: SecurityDataClassification;
  assets?: readonly Asset[];
  actors?: readonly Actor[];
  trustBoundaries?: readonly SecurityArchModel['trustBoundaries'][0][];
  timestamp?: string;
}>;

export type AddThreatInput = Readonly<{
  modelId: string;
  name: string;
  actor: SecurityArchModel['threats'][0]['actor'];
  attackSurface: SecurityArchModel['threats'][0]['attackSurface'];
  scenario: SecurityArchModel['threats'][0]['scenario'];
  severity: ThreatSeverity;
  likelihood: ThreatLikelihood;
  impact: string;
  affectedAssets?: readonly string[];
  tags?: readonly string[];
  timestamp?: string;
}>;

export interface SecurityArchitectureService {
  createModel(input: CreateSecurityModelInput): Promise<SecurityArchModel>;
  getModel(modelId: string): Promise<SecurityArchModel | null>;
  listByProject(projectId: string): Promise<readonly SecurityArchModel[]>;
  addThreat(input: AddThreatInput): Promise<SecurityArchModel | null>;
  addMitigation(modelId: string, threatId: string, control: SecurityControl, status: ControlStatus, residualRisk: ThreatSeverity, timestamp?: string): Promise<SecurityArchModel | null>;
  updateControlStatus(modelId: string, mitigationId: string, status: ControlStatus, timestamp?: string): Promise<SecurityArchModel | null>;
  addComplianceRequirement(modelId: string, requirement: SecurityArchModel['complianceRequirements'][0], timestamp?: string): Promise<SecurityArchModel | null>;
}

export const createSecurityArchitectureService = (
  repo: SecurityArchRepository,
): SecurityArchitectureService => {
  const createModel = async (input: CreateSecurityModelInput): Promise<SecurityArchModel> => {
    const timestamp = input.timestamp ?? new Date().toISOString();
    const existing = await repo.listByProject(input.projectId);
    const version = existing.length + 1;
    const id = deterministicSecurityModelId(input.projectId, version);
    const model: SecurityArchModel = Object.freeze({
      schemaVersion: SECURITY_ARCH_SCHEMA_VERSION,
      id,
      projectId: input.projectId,
      assets: Object.freeze([...(input.assets ?? [])]),
      actors: Object.freeze([...(input.actors ?? [])]),
      trustBoundaries: Object.freeze([...(input.trustBoundaries ?? [])]),
      dataClassification: input.dataClassification,
      threats: Object.freeze([]),
      mitigations: Object.freeze([]),
      controlMappings: Object.freeze({}),
      complianceRequirements: Object.freeze([]),
      controlGaps: Object.freeze([]),
      authReviews: Object.freeze([]),
      authzReviews: Object.freeze([]),
      secretReviews: Object.freeze([]),
      dataProtectionReviews: Object.freeze([]),
      decisions: Object.freeze([]),
      version,
      createdAt: timestamp,
      updatedAt: timestamp,
      metadata: Object.freeze({}),
    });
    await repo.save(model);
    return model;
  };

  const getModel = async (modelId: string): Promise<SecurityArchModel | null> => {
    return repo.load(modelId);
  };

  const listByProject = async (projectId: string): Promise<readonly SecurityArchModel[]> => {
    return repo.listByProject(projectId);
  };

  const addThreat = async (input: AddThreatInput): Promise<SecurityArchModel | null> => {
    const model = await repo.load(input.modelId);
    if (!model) return null;
    const timestamp = input.timestamp ?? new Date().toISOString();
    const threatIndex = model.threats.length + 1;
    const threat: Threat = Object.freeze({
      id: deterministicThreatId(input.modelId, threatIndex),
      name: input.name.trim(),
      actor: input.actor,
      attackSurface: input.attackSurface,
      scenario: input.scenario,
      severity: input.severity,
      likelihood: input.likelihood,
      impact: input.impact.trim(),
      affectedAssets: Object.freeze([...(input.affectedAssets ?? [])]),
      tags: Object.freeze([...(input.tags ?? [])]),
    });
    const updated: SecurityArchModel = Object.freeze({
      ...model,
      threats: Object.freeze([...model.threats, threat]),
      updatedAt: timestamp,
    });
    await repo.save(updated);
    return updated;
  };

  const addMitigation = async (
    modelId: string,
    threatId: string,
    control: SecurityControl,
    status: ControlStatus,
    residualRisk: ThreatSeverity,
    timestamp?: string,
  ): Promise<SecurityArchModel | null> => {
    const model = await repo.load(modelId);
    if (!model) return null;
    const t = timestamp ?? new Date().toISOString();
    const mitigationIndex = model.mitigations.length + 1;
    const mitigation: Mitigation = Object.freeze({
      id: deterministicMitigationId(modelId, mitigationIndex),
      threatId,
      control,
      status,
      residualRisk,
    });
    const updated: SecurityArchModel = Object.freeze({
      ...model,
      mitigations: Object.freeze([...model.mitigations, mitigation]),
      updatedAt: t,
    });
    await repo.save(updated);
    return updated;
  };

  const updateControlStatus = async (
    modelId: string,
    mitigationId: string,
    status: ControlStatus,
    timestamp?: string,
  ): Promise<SecurityArchModel | null> => {
    const model = await repo.load(modelId);
    if (!model) return null;
    const t = timestamp ?? new Date().toISOString();
    const mitigations = model.mitigations.map(m =>
      m.id === mitigationId ? Object.freeze({ ...m, status }) : m,
    );
    const updated: SecurityArchModel = Object.freeze({ ...model, mitigations: Object.freeze(mitigations), updatedAt: t });
    await repo.save(updated);
    return updated;
  };

  const addComplianceRequirement = async (
    modelId: string,
    requirement: SecurityArchModel['complianceRequirements'][0],
    timestamp?: string,
  ): Promise<SecurityArchModel | null> => {
    const model = await repo.load(modelId);
    if (!model) return null;
    const t = timestamp ?? new Date().toISOString();
    const updated: SecurityArchModel = Object.freeze({
      ...model,
      complianceRequirements: Object.freeze([...model.complianceRequirements, requirement]),
      updatedAt: t,
    });
    await repo.save(updated);
    return updated;
  };

  return Object.freeze({
    createModel,
    getModel,
    listByProject,
    addThreat,
    addMitigation,
    updateControlStatus,
    addComplianceRequirement,
  }) satisfies SecurityArchitectureService;
};
