import type {
  MigrationWave, MigrationMilestone,
  CutoverPlan, MigrationReadiness, MigrationSimulationInput,
} from './types.js';
import {
  deterministicMigrationWaveId, deterministicMigrationMilestoneId,
  deterministicReadinessId,
} from './types.js';

export interface MigrationRepository {
  existsMigrationWave(waveId: string): Promise<boolean>;
  loadMigrationWave(waveId: string): Promise<MigrationWave | null>;
  saveMigrationWave(wave: MigrationWave): Promise<void>;
  listMigrationWavesByProject(projectId: string): Promise<readonly MigrationWave[]>;
  deleteMigrationWave(waveId: string): Promise<boolean>;

  existsMigrationMilestone(milestoneId: string): Promise<boolean>;
  loadMigrationMilestone(milestoneId: string): Promise<MigrationMilestone | null>;
  saveMigrationMilestone(milestone: MigrationMilestone): Promise<void>;
  listMilestonesByWave(waveId: string): Promise<readonly MigrationMilestone[]>;
  deleteMigrationMilestone(milestoneId: string): Promise<boolean>;

  saveCutoverPlan(plan: CutoverPlan): Promise<void>;
  loadCutoverPlan(planId: string): Promise<CutoverPlan | null>;

  saveReadiness(readiness: MigrationReadiness): Promise<void>;
  loadReadiness(readinessId: string): Promise<MigrationReadiness | null>;
}

export type CreateMigrationWaveInput = Readonly<{
  projectId: string;
  name: string;
  sequence: number;
  description: string;
  modules?: readonly string[];
  dependencies?: readonly string[];
  risks?: readonly string[];
  estimatedEffort?: string;
  startDate?: string;
  endDate?: string;
  timestamp?: string;
}>;

export interface MigrationService {
  createWave(input: CreateMigrationWaveInput): Promise<MigrationWave>;
  createMilestone(input: CreateMilestoneInput): Promise<MigrationMilestone>;
  createCutoverPlan(input: CreateCutoverPlanInput): Promise<CutoverPlan>;
  assessReadiness(input: AssessReadinessInput): Promise<MigrationReadiness>;
  getWave(waveId: string): Promise<MigrationWave | null>;
  listWaves(projectId: string): Promise<readonly MigrationWave[]>;
  runSimulation(input: MigrationSimulationInput): Promise<MigrationSimulationResult>;
}

export type MigrationSimulationResult = Readonly<{
  valid: boolean;
  risks: readonly string[];
  gaps: readonly string[];
  recommendations: readonly string[];
  estimatedDuration: string;
  waveOrder: readonly string[];
}>;

export type CreateMilestoneInput = Readonly<{
  projectId: string;
  waveId: string;
  name: string;
  description: string;
  dueDate?: string;
  completionCriteria?: readonly string[];
  validationCheckpoints?: readonly string[];
  timestamp?: string;
}>;

export type CreateCutoverPlanInput = Readonly<{
  projectId: string;
  waveId: string;
  steps?: readonly string[];
  validationSteps?: readonly string[];
  rollbackSteps?: readonly string[];
  estimatedDuration?: string;
  scheduledDate?: string;
  approvalRequired?: boolean;
  timestamp?: string;
}>;

export type AssessReadinessInput = Readonly<{
  projectId: string;
  waveId: string;
  categories?: Readonly<Record<string, number>>;
  blockers?: readonly string[];
  recommendations?: readonly string[];
  timestamp?: string;
}>;

export const createMigrationService = (
  repo: MigrationRepository,
): MigrationService => {
  const createWave = async (input: CreateMigrationWaveInput): Promise<MigrationWave> => {
    const all = await repo.listMigrationWavesByProject(input.projectId);
    const waveId = deterministicMigrationWaveId(input.projectId, all.length + 1);

    const wave: MigrationWave = Object.freeze({
      waveId,
      projectId: input.projectId,
      name: input.name.trim(),
      sequence: input.sequence,
      description: input.description.trim(),
      modules: input.modules ? Object.freeze([...input.modules]) : Object.freeze([]),
      dependencies: input.dependencies ? Object.freeze([...input.dependencies]) : Object.freeze([]),
      risks: input.risks ? Object.freeze([...input.risks]) : Object.freeze([]),
      estimatedEffort: input.estimatedEffort ?? 'TBD',
      startDate: input.startDate,
      endDate: input.endDate,
    });

    await repo.saveMigrationWave(wave);
    return wave;
  };

  const createMilestone = async (input: CreateMilestoneInput): Promise<MigrationMilestone> => {
    const milestoneId = deterministicMigrationMilestoneId(input.projectId, input.waveId, 0);

    const milestone: MigrationMilestone = Object.freeze({
      milestoneId,
      projectId: input.projectId,
      waveId: input.waveId,
      name: input.name.trim(),
      description: input.description.trim(),
      dueDate: input.dueDate,
      completionCriteria: input.completionCriteria ? Object.freeze([...input.completionCriteria]) : Object.freeze([]),
      validationCheckpoints: input.validationCheckpoints ? Object.freeze([...input.validationCheckpoints]) : Object.freeze([]),
    });

    await repo.saveMigrationMilestone(milestone);
    return milestone;
  };

  const createCutoverPlan = async (input: CreateCutoverPlanInput): Promise<CutoverPlan> => {
    const cutoverPlanId = `migration.cutover.${input.projectId}.${input.waveId}`;

    const plan: CutoverPlan = Object.freeze({
      cutoverPlanId,
      projectId: input.projectId,
      waveId: input.waveId,
      steps: input.steps ? Object.freeze([...input.steps]) : Object.freeze([]),
      validationSteps: input.validationSteps ? Object.freeze([...input.validationSteps]) : Object.freeze([]),
      rollbackSteps: input.rollbackSteps ? Object.freeze([...input.rollbackSteps]) : Object.freeze([]),
      estimatedDuration: input.estimatedDuration ?? 'TBD',
      scheduledDate: input.scheduledDate,
      approvalRequired: input.approvalRequired ?? true,
    });

    await repo.saveCutoverPlan(plan);
    return plan;
  };

  const assessReadiness = async (input: AssessReadinessInput): Promise<MigrationReadiness> => {
    const readinessId = deterministicReadinessId(input.projectId, input.waveId);
    const categoryScores = input.categories ?? {};
    const values = Object.values(categoryScores);
    const overallScore = values.length > 0 ? values.reduce((a, b) => a + b, 0) / values.length : 0;

    const readiness: MigrationReadiness = Object.freeze({
      readinessId,
      projectId: input.projectId,
      waveId: input.waveId,
      overallScore: Math.round(overallScore * 100) / 100,
      categories: Object.freeze({ ...categoryScores }),
      blockers: input.blockers ? Object.freeze([...input.blockers]) : Object.freeze([]),
      recommendations: input.recommendations ? Object.freeze([...input.recommendations]) : Object.freeze([]),
      assessedAt: new Date().toISOString(),
    });

    await repo.saveReadiness(readiness);
    return readiness;
  };

  const getWave = async (waveId: string): Promise<MigrationWave | null> => {
    return repo.loadMigrationWave(waveId);
  };

  const listWaves = async (projectId: string): Promise<readonly MigrationWave[]> => {
    return repo.listMigrationWavesByProject(projectId);
  };

  const runSimulation = async (input: MigrationSimulationInput): Promise<MigrationSimulationResult> => {
    const gaps: string[] = [];
    const risks: string[] = [];
    const recommendations: string[] = [];

    for (const constraint of input.constraints) {
      risks.push(`Constraint: ${constraint.description}`);
    }
    for (const risk of input.risks) {
      risks.push(`Risk: ${risk.description}`);
    }
    for (const dep of input.dependencies) {
      if (dep.critical) {
        recommendations.push(`Critical dependency: ${dep.sourceId} -> ${dep.targetId}`);
      }
    }

    const waveOrder = input.waves
      .slice()
      .sort((a, b) => a.sequence - b.sequence)
      .map((w) => w.waveId);

    return Object.freeze({
      valid: risks.length === 0,
      risks: Object.freeze(risks),
      gaps: Object.freeze(gaps),
      recommendations: Object.freeze(recommendations),
      estimatedDuration: 'TBD',
      waveOrder: Object.freeze(waveOrder),
    });
  };

  return Object.freeze({
    createWave,
    createMilestone,
    createCutoverPlan,
    assessReadiness,
    getWave,
    listWaves,
    runSimulation,
  }) satisfies MigrationService;
};
