export const MISSION_EVENT_NAMES = {
  CREATED: 'orivox.mission.mission.created',
  UPDATED: 'orivox.mission.mission.updated',
  STATUS_CHANGED: 'orivox.mission.mission.status_changed',
  ARCHIVED: 'orivox.mission.mission.archived',
} as const;

export type MissionEventName = (typeof MISSION_EVENT_NAMES)[keyof typeof MISSION_EVENT_NAMES];

export interface MissionEvent {
  readonly eventName: MissionEventName;
  readonly missionId: string;
  readonly organizationId: string;
  readonly tenantId?: string;
  readonly actorId: string;
  readonly timestamp: string;
  readonly payload: Record<string, unknown>;
}
