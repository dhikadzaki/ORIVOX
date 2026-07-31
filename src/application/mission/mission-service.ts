import type { MissionErrorCode } from '../../core/mission/errors.js';
import { MISSION_SCHEMA_VERSION, type Mission, type MissionOwner, type MissionScope, type MissionStatus } from '../../core/mission/models.js';
import type { MissionRepository } from '../../core/mission/repository-port.js';

export interface MissionResult<T = unknown> {
  ok: boolean;
  value?: T;
  values: readonly T[];
  errors: readonly { code: string; message: string }[];
}

const ok = <T>(value: T): MissionResult<T> => ({ ok: true, value, values: [], errors: [] });
const okList = <T>(values: readonly T[]): MissionResult<T> => ({ ok: true, values, errors: [] });
const fail = (code: MissionErrorCode, message: string): MissionResult<never> => ({ ok: false, values: [], errors: [{ code, message }] });

const nowIso = (): string => new Date().toISOString();

export const createMissionService = (repository: MissionRepository) => {
  const createMission = async (input: {
    name: string;
    description: string;
    owner: MissionOwner;
    scope: MissionScope;
    parentMissionId?: string;
  }): Promise<MissionResult<Mission>> => {
    if (!input.name || input.name.trim().length === 0) return fail('MISSION_INVALID', 'Mission name is required.');
    if (!input.owner.entityId) return fail('MISSION_OWNER_MISSING', 'Mission must have an owner.');
    if (!input.scope.organizationId) return fail('MISSION_SCOPE_DENIED', 'Mission must have an organization scope.');

    const missionId = `mission-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    const mission: Mission = {
      missionId,
      version: MISSION_SCHEMA_VERSION,
      name: input.name.trim(),
      description: input.description.trim(),
      status: 'draft',
      owner: input.owner,
      scope: input.scope,
      ...(input.parentMissionId === undefined ? {} : { parentMissionId: input.parentMissionId }),
      createdAt: nowIso(),
      updatedAt: nowIso(),
      metadata: {},
    };
    await repository.save(mission);
    return ok(mission);
  };

  const getMission = async (missionId: string): Promise<MissionResult<Mission>> => {
    const mission = await repository.findById(missionId);
    if (!mission) return fail('MISSION_NOT_FOUND', `Mission '${missionId}' not found.`);
    return ok(mission);
  };

  const updateStatus = async (missionId: string, status: MissionStatus): Promise<MissionResult<Mission>> => {
    const mission = await repository.findById(missionId);
    if (!mission) return fail('MISSION_NOT_FOUND', `Mission '${missionId}' not found.`);
    const validTransitions: Record<MissionStatus, readonly MissionStatus[]> = {
      draft: ['active', 'cancelled'],
      active: ['paused', 'completed', 'cancelled'],
      paused: ['active', 'cancelled'],
      completed: ['archived'],
      cancelled: ['archived'],
      archived: [],
    };
    const allowed = validTransitions[mission.status];
    if (!allowed.includes(status)) return fail('MISSION_STATUS_INVALID', `Cannot transition from '${mission.status}' to '${status}'.`);
    const updated: Mission = { ...mission, status, updatedAt: nowIso() };
    await repository.save(updated);
    return ok(updated);
  };

  const listByOrganization = async (organizationId: string): Promise<MissionResult<Mission>> => {
    const missions = await repository.findByOrganization(organizationId);
    return okList(missions);
  };

  const deleteMission = async (missionId: string): Promise<MissionResult<void>> => {
    const deleted = await repository.delete(missionId);
    if (!deleted) return fail('MISSION_NOT_FOUND', `Mission '${missionId}' not found.`);
    return ok(void 0);
  };

  return { createMission, getMission, updateStatus, listByOrganization, deleteMission };
};

export type MissionService = ReturnType<typeof createMissionService>;
