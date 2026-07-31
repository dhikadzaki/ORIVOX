export type EngineeringEventType =
  | 'orivox.engineering.project.created'
  | 'orivox.engineering.project.status_changed'
  | 'orivox.engineering.project.completed'
  | 'orivox.engineering.project.cancelled'
  | 'orivox.engineering.run.created'
  | 'orivox.engineering.run.status_changed'
  | 'orivox.engineering.run.completed'
  | 'orivox.engineering.run.failed'
  | 'orivox.engineering.specification.compiled'
  | 'orivox.engineering.plan.created'
  | 'orivox.engineering.workspace.prepared'
  | 'orivox.engineering.code.generated'
  | 'orivox.engineering.patch.proposed'
  | 'orivox.engineering.patch.applied'
  | 'orivox.engineering.patch.rollback'
  | 'orivox.engineering.build.completed'
  | 'orivox.engineering.test.completed'
  | 'orivox.engineering.failure.analyzed'
  | 'orivox.engineering.fix.proposed'
  | 'orivox.engineering.review.completed'
  | 'orivox.engineering.security.completed'
  | 'orivox.engineering.release.created'
  | 'orivox.engineering.deployment.started'
  | 'orivox.engineering.deployment.completed'
  | 'orivox.engineering.rollback.started'
  | 'orivox.engineering.rollback.completed'
  | 'orivox.engineering.error.occurred';

export const ENGINEERING_EVENT_TYPES = Object.freeze([
  'orivox.engineering.project.created',
  'orivox.engineering.project.status_changed',
  'orivox.engineering.project.completed',
  'orivox.engineering.project.cancelled',
  'orivox.engineering.run.created',
  'orivox.engineering.run.status_changed',
  'orivox.engineering.run.completed',
  'orivox.engineering.run.failed',
  'orivox.engineering.specification.compiled',
  'orivox.engineering.plan.created',
  'orivox.engineering.workspace.prepared',
  'orivox.engineering.code.generated',
  'orivox.engineering.patch.proposed',
  'orivox.engineering.patch.applied',
  'orivox.engineering.patch.rollback',
  'orivox.engineering.build.completed',
  'orivox.engineering.test.completed',
  'orivox.engineering.failure.analyzed',
  'orivox.engineering.fix.proposed',
  'orivox.engineering.review.completed',
  'orivox.engineering.security.completed',
  'orivox.engineering.release.created',
  'orivox.engineering.deployment.started',
  'orivox.engineering.deployment.completed',
  'orivox.engineering.rollback.started',
  'orivox.engineering.rollback.completed',
  'orivox.engineering.error.occurred',
] as const satisfies readonly EngineeringEventType[]);

export const isEngineeringEventType = (value: unknown): value is EngineeringEventType =>
  typeof value === 'string' && ENGINEERING_EVENT_TYPES.includes(value as EngineeringEventType);

export type EngineeringEvent = Readonly<{
  eventType: EngineeringEventType;
  projectId: string;
  runId?: string;
  taskId?: string;
  timestamp: string;
  source: string;
  payload?: Readonly<Record<string, unknown>>;
}>;
