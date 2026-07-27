import {
  BrainRequest,
  BrainResult,
  Conclusion,
  DecisionOutput,
  ValidationIssue,
} from '../brain.types.js';
import { BrainRegistry, createBrainRegistry } from '../registry/index.js';

export interface Cortex {
  think(request: BrainRequest): BrainResult;
  reset(): void;
}

const createResponse = (
  request: BrainRequest,
  decision: DecisionOutput,
  issues: ValidationIssue[]
): string => {
  const warnings = issues.filter((i) => i.severity === 'warning').length;
  const infos = issues.filter((i) => i.severity === 'info').length;
  const parts = [
    `ORIVOX analyzed: "${request.request}"`,
    `Decision: ${decision.selected}`,
    `Confidence: ${decision.confidence}%`,
  ];
  if (warnings > 0) parts.push(`Warnings: ${warnings}`);
  if (infos > 0) parts.push(`Notes: ${infos}`);
  parts.push(`Reason: ${decision.reason}`);
  return parts.join(' | ');
};

export const createCortex = (brain: BrainRegistry): Cortex => {
  return {
    think: (request: BrainRequest): BrainResult => {
      try {
        const plan = brain.planner.createPlan(request.request);
        brain.context.clear();

        brain.state.setState('Understanding');
        brain.context.set('request', request.request);
        if (request.projectContext) {
          for (const [key, value] of Object.entries(request.projectContext)) {
            brain.context.set(key, value);
          }
        }

        brain.state.setState('Retrieving');
        const retrieved = brain.retrieval.search(request.request);

        brain.state.setState('Reasoning');
        const conclusions: Conclusion[] = brain.reasoning.reason(
          request.request,
          brain.retrieval,
          brain.context,
          brain.attention
        );

        brain.state.setState('Validating');
        const issues = brain.validation.validate(conclusions, brain.context);

        brain.state.setState('Deciding');
        const decision = brain.decision.decide(conclusions, issues);

        brain.state.setState('Responding');
        const response = createResponse(request, decision, issues);

        brain.memory.store({
          id: `ctx-${request.id}`,
          category: 'history',
          content: `Retrieved ${retrieved.length} items for request: ${request.request}`,
          tags: ['cortex', 'retrieval'],
          createdAt: new Date().toISOString(),
        });

        brain.state.setState('Finished');
        plan.currentStageIndex = Math.max(0, plan.stages.length - 1);

        return {
          requestId: request.id,
          state: brain.state.getState(),
          plan,
          conclusions,
          issues,
          decision,
          response,
        };
      } catch (error) {
        brain.context.clear();
        brain.state.setState('Idle');
        throw error;
      }
    },
    reset: (): void => {
      brain.context.clear();
      brain.memory.clear();
      brain.state.setState('Idle');
    },
  };
};

export const createBrain = (): Cortex => {
  return createCortex(createBrainRegistry());
};
