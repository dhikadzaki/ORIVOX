import { BrainState, Plan, PlanStage } from '../brain.types.js';

export interface Planner {
  createPlan(request: string): Plan;
  getDefaultStages(): BrainState[];
}

export const createPlanner = (): Planner => {
  return {
    createPlan: (request: string): Plan => {
      const stages: PlanStage[] = [
        { module: 'state', action: 'set Understanding' },
        { module: 'context', action: 'load project context' },
        { module: 'retrieval', action: 'search knowledge and memory' },
        { module: 'attention', action: 'compute priorities' },
        { module: 'reasoning', action: 'produce candidate conclusions' },
        { module: 'validation', action: 'validate conclusions' },
        { module: 'decision', action: 'select final output' },
        { module: 'state', action: 'set Responding' },
      ];

      if (request.toLowerCase().includes('security')) {
        stages.splice(2, 0, {
          module: 'attention',
          action: 'boost security priority',
        });
      }

      return { stages, currentStageIndex: 0 };
    },
    getDefaultStages: (): BrainState[] => {
      return [
        'Understanding',
        'Retrieving',
        'Reasoning',
        'Validating',
        'Deciding',
        'Responding',
        'Finished',
      ];
    },
  };
};
