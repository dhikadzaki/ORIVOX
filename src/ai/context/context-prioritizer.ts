import {
  CONTEXT_SECTION_PRIORITIES,
  AiContextError,
  type AiContextSection,
  type ContextSectionName,
  type ContextSectionPriority,
} from './context.types.js';

export const CONTEXT_SECTION_PRIORITY_BY_NAME: Readonly<
  Record<ContextSectionName, ContextSectionPriority>
> = Object.freeze({
  originalInput: 1,
  goal: 2,
  functionalRequirements: 3,
  actors: 4,
  stakeholders: 4,
  nonFunctionalRequirements: 5,
  clarificationQuestions: 6,
  validationIssues: 7,
  constraints: 8,
  assumptions: 8,
  entities: 9,
  problemStatement: 10,
  metadata: 10,
  warnings: 10,
  notes: 10,
  businessRules: 10,
});

export const REQUIRED_CONTEXT_SECTIONS: ReadonlySet<ContextSectionName> = new Set([
  'originalInput',
  'goal',
  'functionalRequirements',
  'actors',
]);

export const isContextSectionPriority = (
  value: unknown
): value is ContextSectionPriority =>
  CONTEXT_SECTION_PRIORITIES.some((priority) => priority === value);

export const priorityForContextSection = (
  name: ContextSectionName
): ContextSectionPriority => CONTEXT_SECTION_PRIORITY_BY_NAME[name];

export const isRequiredContextSection = (name: ContextSectionName): boolean =>
  REQUIRED_CONTEXT_SECTIONS.has(name);

export const sortContextSections = (
  sections: readonly AiContextSection[]
): readonly AiContextSection[] =>
  Object.freeze(
    sections
      .map((section, index) => ({ section, index }))
      .sort((left, right) => {
        if (left.section.priority !== right.section.priority) {
          return left.section.priority - right.section.priority;
        }
        return left.index - right.index;
      })
      .map(({ section }) => section)
  );

export const assertValidContextSectionPriority = (
  priority: unknown,
  path: string
): asserts priority is ContextSectionPriority => {
  if (!isContextSectionPriority(priority)) {
    throw new AiContextError({
      code: 'INVALID_CONTEXT',
      message: 'invalid context section priority',
      path,
      value: priority,
    });
  }
};
