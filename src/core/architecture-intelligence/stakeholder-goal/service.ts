import type { Stakeholder, Goal, StakeholderRole, GoalType, GoalPriority, DesiredOutcome, SuccessCriterion } from './types.js';
import { STAKEHOLDER_GOAL_SCHEMA_VERSION, deterministicStakeholderId, deterministicGoalId } from './types.js';

export interface StakeholderRepository {
  exists(stakeholderId: string): Promise<boolean>;
  load(stakeholderId: string): Promise<Stakeholder | null>;
  save(stakeholder: Stakeholder): Promise<void>;
  listByProject(projectId: string): Promise<readonly Stakeholder[]>;
  delete(stakeholderId: string): Promise<boolean>;
}

export interface GoalRepository {
  exists(goalId: string): Promise<boolean>;
  load(goalId: string): Promise<Goal | null>;
  save(goal: Goal): Promise<void>;
  listByProject(projectId: string): Promise<readonly Goal[]>;
  delete(goalId: string): Promise<boolean>;
}

export type CreateStakeholderInput = Readonly<{
  projectId: string;
  name: string;
  role: StakeholderRole;
  influence?: InfluenceLevel;
  responsibility?: readonly ResponsibilityArea[];
  concerns?: readonly ConcernCategory[];
  contactRef?: string;
  tags?: readonly string[];
  timestamp?: string;
}>;

import type { InfluenceLevel, ResponsibilityArea, ConcernCategory } from './types.js';

export interface StakeholderGoalService {
  createStakeholder(input: CreateStakeholderInput): Promise<Stakeholder>;
  createGoal(input: CreateGoalInput): Promise<Goal>;
  getGoal(goalId: string): Promise<Goal | null>;
  listByProject(projectId: string): Promise<{ stakeholders: readonly Stakeholder[]; goals: readonly Goal[] }>;
}

export type CreateGoalInput = Readonly<{
  projectId: string;
  name: string;
  description: string;
  type: GoalType;
  priority?: GoalPriority;
  desiredOutcomes?: readonly DesiredOutcome[];
  successCriteria?: readonly SuccessCriterion[];
  stakeholderIds?: readonly string[];
  requirementCandidateIds?: readonly string[];
  tags?: readonly string[];
  timestamp?: string;
}>;

export const createStakeholderGoalService = (
  stakeholderRepo: StakeholderRepository,
  goalRepo: GoalRepository,
): StakeholderGoalService => {
  const createStakeholder = async (input: CreateStakeholderInput): Promise<Stakeholder> => {
    const timestamp = input.timestamp ?? new Date().toISOString();
    const all = await stakeholderRepo.listByProject(input.projectId);
    const stakeholderId = deterministicStakeholderId(input.projectId, input.role, all.length + 1);

    const stakeholder: Stakeholder = Object.freeze({
      schemaVersion: STAKEHOLDER_GOAL_SCHEMA_VERSION,
      stakeholderId,
      projectId: input.projectId,
      name: input.name.trim(),
      role: input.role,
      influence: input.influence ?? 'medium',
      responsibility: input.responsibility ? Object.freeze([...input.responsibility]) : Object.freeze([]),
      concerns: input.concerns ? Object.freeze([...input.concerns]) : Object.freeze([]),
      contactRef: input.contactRef,
      tags: input.tags ? Object.freeze([...input.tags]) : Object.freeze([]),
      version: 1,
      createdAt: timestamp,
      updatedAt: timestamp,
      metadata: Object.freeze({}),
    });

    await stakeholderRepo.save(stakeholder);
    return stakeholder;
  };

  const createGoal = async (input: CreateGoalInput): Promise<Goal> => {
    const timestamp = input.timestamp ?? new Date().toISOString();
    const goalId = deterministicGoalId(input.projectId, input.name);

    const goal: Goal = Object.freeze({
      schemaVersion: STAKEHOLDER_GOAL_SCHEMA_VERSION,
      goalId,
      projectId: input.projectId,
      name: input.name.trim(),
      description: input.description.trim(),
      type: input.type,
      priority: input.priority ?? 'medium',
      desiredOutcomes: input.desiredOutcomes ? Object.freeze([...input.desiredOutcomes]) : Object.freeze([]),
      successCriteria: input.successCriteria ? Object.freeze([...input.successCriteria]) : Object.freeze([]),
      relations: Object.freeze([]),
      stakeholderIds: input.stakeholderIds ? Object.freeze([...input.stakeholderIds]) : Object.freeze([]),
      requirementCandidateIds: input.requirementCandidateIds ? Object.freeze([...input.requirementCandidateIds]) : Object.freeze([]),
      tags: input.tags ? Object.freeze([...input.tags]) : Object.freeze([]),
      version: 1,
      createdAt: timestamp,
      updatedAt: timestamp,
      metadata: Object.freeze({}),
    });

    await goalRepo.save(goal);
    return goal;
  };

  const getGoal = async (goalId: string): Promise<Goal | null> => {
    return goalRepo.load(goalId);
  };

  const listByProject = async (projectId: string): Promise<{ stakeholders: readonly Stakeholder[]; goals: readonly Goal[] }> => {
    const [stakeholders, goals] = await Promise.all([
      stakeholderRepo.listByProject(projectId),
      goalRepo.listByProject(projectId),
    ]);
    return { stakeholders, goals };
  };

  return Object.freeze({
    createStakeholder,
    createGoal,
    getGoal,
    listByProject,
  }) satisfies StakeholderGoalService;
};
