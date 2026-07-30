import { createFedOpsError, type FedOpsResult } from '../federation-ops-models.js';
import type { FederatedEvent, ReplicationCursor, ConflictRecord, RegionalControlPlane } from '../federation-ops-models.js';

const ok = <T>(value: T): FedOpsResult<T> => ({ ok: true, value, values: [], errors: [] });
const fail = (code: string, msg: string): FedOpsResult<never> => ({ ok: false, values: [], errors: [createFedOpsError(code, msg)] });

export const createInfraService = () => {
  let fedEvents: FederatedEvent[] = [];
  let cursors: ReplicationCursor[] = [];
  let conflicts: ConflictRecord[] = [];
  let regions: RegionalControlPlane[] = [];

  return {
    publishFederatedEvent: (event: FederatedEvent): FedOpsResult<FederatedEvent> => { fedEvents = [...fedEvents, { ...event }]; return ok(event); },
    updateReplicationCursor: (cursor: ReplicationCursor): FedOpsResult<ReplicationCursor> => {
      const idx = cursors.findIndex((c) => c.cursorId === cursor.cursorId);
      if (idx >= 0) cursors[idx] = { ...cursor };
      else cursors = [...cursors, { ...cursor }];
      return ok(cursor);
    },
    recordConflict: (conflict: ConflictRecord): FedOpsResult<ConflictRecord> => { conflicts = [...conflicts, { ...conflict }]; return ok(conflict); },
    resolveConflict: (conflictId: string, method: ConflictRecord['resolutionMethod']): FedOpsResult<ConflictRecord> => {
      const idx = conflicts.findIndex((c) => c.conflictId === conflictId);
      if (idx === -1) return fail('CONFLICT_NOT_FOUND', 'Conflict not found.');
      conflicts[idx] = { ...conflicts[idx], status: method === 'deterministic_merge' ? 'resolved_auto' as const : 'resolved_manual' as const, resolutionMethod: method, resolvedAt: new Date().toISOString() };
      return ok(conflicts[idx]);
    },
    registerRegion: (region: RegionalControlPlane): FedOpsResult<RegionalControlPlane> => { regions = [...regions, { ...region }]; return ok(region); },
    failoverRegion: (regionId: string, targetRegionId: string): FedOpsResult<RegionalControlPlane> => {
      const idx = regions.findIndex((r) => r.regionId === regionId);
      if (idx === -1) return fail('REGION_NOT_FOUND', 'Region not found.');
      regions[idx] = { ...regions[idx], status: 'degraded' as const, failoverTargetRegionId: targetRegionId };
      return ok(regions[idx]);
    },
  };
};

export type InfraService = ReturnType<typeof createInfraService>;
