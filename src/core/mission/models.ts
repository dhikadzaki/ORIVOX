export const MISSION_SCHEMA_VERSION = '1.0';

export type MissionStatus =
  | 'draft'
  | 'active'
  | 'paused'
  | 'completed'
  | 'cancelled'
  | 'archived';

export interface MissionOwner {
  readonly entityType: 'user' | 'organization' | 'team';
  readonly entityId: string;
  readonly displayName: string;
}

export interface MissionScope {
  readonly organizationId: string;
  readonly tenantId?: string;
  readonly workspaceId?: string;
}

export interface Mission {
  readonly missionId: string;
  readonly version: string;
  readonly name: string;
  readonly description: string;
  readonly status: MissionStatus;
  readonly owner: MissionOwner;
  readonly scope: MissionScope;
  readonly parentMissionId?: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly metadata: Record<string, string>;
}
