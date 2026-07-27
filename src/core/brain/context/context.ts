import { ContextItem } from '../brain.types.js';

export interface Context {
  set(key: string, value: unknown): void;
  get<T = unknown>(key: string): T | undefined;
  getAll(): ContextItem[];
  clear(): void;
  snapshot(): Record<string, unknown>;
}

const hasCircularReference = (
  value: unknown,
  ancestors = new WeakSet<object>()
): boolean => {
  if (value === null || typeof value !== 'object') return false;
  if (ancestors.has(value)) return true;

  ancestors.add(value);
  const circular = Object.values(value).some((item) =>
    hasCircularReference(item, ancestors)
  );
  ancestors.delete(value);
  return circular;
};

const toJsonCompatible = (
  value: unknown,
  ancestors = new WeakSet<object>()
): unknown => {
  if (typeof value === 'bigint') return value.toString();
  if (value === null || typeof value !== 'object') return value;
  if (ancestors.has(value)) return '[Circular]';

  ancestors.add(value);
  const result = Array.isArray(value)
    ? value.map((item) => toJsonCompatible(item, ancestors))
    : Object.fromEntries(
        Object.entries(value).map(([key, item]) => [
          key,
          toJsonCompatible(item, ancestors),
        ])
      );
  ancestors.delete(value);
  return result;
};

const cloneForRead = <T>(value: T): T => {
  const cloned = structuredClone(value);
  if (
    cloned !== null &&
    typeof cloned === 'object' &&
    hasCircularReference(cloned)
  ) {
    Object.defineProperty(cloned, 'toJSON', {
      configurable: true,
      enumerable: false,
      value: () => toJsonCompatible(cloned),
    });
  }
  return cloned;
};

export const createContext = (): Context => {
  const data = new Map<string, unknown>();

  return {
    set: (key: string, value: unknown): void => {
      data.set(key, structuredClone(value));
    },
    get: <T = unknown>(key: string): T | undefined => {
      if (!data.has(key)) return undefined;
      return cloneForRead(data.get(key)) as T;
    },
    getAll: (): ContextItem[] => {
      return cloneForRead(
        Array.from(data.entries()).map(([key, value]) => ({ key, value }))
      );
    },
    clear: (): void => {
      data.clear();
    },
    snapshot: (): Record<string, unknown> => {
      return cloneForRead(Object.fromEntries(data));
    },
  };
};
