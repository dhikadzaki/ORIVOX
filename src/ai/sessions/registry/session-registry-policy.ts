export type SessionRegistryPolicy = Readonly<{
  maxEntries: number;
  rejectDuplicateSessionIds: boolean;
  preserveStableOrder: true;
}>;

export const DEFAULT_SESSION_REGISTRY_POLICY: SessionRegistryPolicy = Object.freeze({
  maxEntries: 1000,
  rejectDuplicateSessionIds: true,
  preserveStableOrder: true,
});
