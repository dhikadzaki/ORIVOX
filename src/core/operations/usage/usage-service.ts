export type UsageEvent = Readonly<{
  eventId: string;
  featureId: string;
  actorRef: string;
  tenantScope: string;
  action: string;
  durationMs: number;
  success: boolean;
  timestamp: string;
  metadata: Record<string, string | number | boolean | null>;
}>;

export type UsageResult<T = UsageEvent> = Readonly<{
  ok: boolean;
  value?: T;
  values: readonly T[];
  errors: readonly { code: string; message: string }[];
}>;

const ok = <T>(value: T): UsageResult<T> => Object.freeze({
  ok: true, value: structuredClone(value) as T,
  values: Object.freeze([]), errors: Object.freeze([]),
});

const okList = <T>(values: readonly T[]): UsageResult<T> => Object.freeze({
  ok: true, values: Object.freeze(values.map((v) => structuredClone(v) as T)),
  errors: Object.freeze([]),
});

export type UsageService = Readonly<{
  recordEvent(event: UsageEvent): UsageResult<UsageEvent>;
  getEvents(featureId?: string, since?: string): UsageResult<UsageEvent>;
  getAdoptionRate(featureId: string): UsageResult<{ featureId: string; totalEvents: number; uniqueActors: number }>;
  getRetentionRate(featureId: string, since: string): UsageResult<{ featureId: string; returningActors: number; totalActors: number; retentionRate: number }>;
}>;

export const createUsageService = (): UsageService => {
  let events = Object.freeze([] as UsageEvent[]);

  const service: UsageService = Object.freeze({
    recordEvent: (event): UsageResult<UsageEvent> => {
      events = Object.freeze([...events, structuredClone(event) as UsageEvent]);
      return ok(event);
    },
    getEvents: (featureId, since): UsageResult<UsageEvent> => {
      let filtered = events;
      if (featureId !== undefined) filtered = filtered.filter((e) => e.featureId === featureId);
      if (since !== undefined) filtered = filtered.filter((e) => e.timestamp >= since);
      return okList(filtered);
    },
    getAdoptionRate: (featureId): UsageResult<{ featureId: string; totalEvents: number; uniqueActors: number }> => {
      const featureEvents = events.filter((e) => e.featureId === featureId);
      const uniqueActors = new Set(featureEvents.map((e) => e.actorRef)).size;
      return ok({ featureId, totalEvents: featureEvents.length, uniqueActors });
    },
    getRetentionRate: (featureId, since): UsageResult<{ featureId: string; returningActors: number; totalActors: number; retentionRate: number }> => {
      const periodEvents = events.filter((e) => e.featureId === featureId && e.timestamp >= since);
      const actorEvents = new Map<string, number>();
      for (const e of periodEvents) {
        actorEvents.set(e.actorRef, (actorEvents.get(e.actorRef) ?? 0) + 1);
      }
      const totalActors = actorEvents.size;
      const returningActors = [...actorEvents.values()].filter((c) => c > 1).length;
      const retentionRate = totalActors === 0 ? 0 : Math.round((returningActors / totalActors) * 100);
      return ok({ featureId, returningActors, totalActors, retentionRate });
    },
  });

  return service;
};
