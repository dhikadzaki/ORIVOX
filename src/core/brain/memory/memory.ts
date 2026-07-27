import { MemoryCategory, MemoryEntry, MemoryQuery } from '../brain.types.js';

export interface Memory {
  store(entry: MemoryEntry): void;
  retrieve(query: MemoryQuery): MemoryEntry[];
  getById(id: string): MemoryEntry | undefined;
  getAll(): MemoryEntry[];
  hasContent(content: string): boolean;
  clear(): void;
}

let memoryCounter = 0;

const cloneEntry = (entry: MemoryEntry): MemoryEntry => structuredClone(entry);

const normalizeQueryValue = (value: string): string =>
  value.normalize('NFKC').trim().toLowerCase();

export interface MemoryOptions {
  maxEntries?: number;
}

export const createMemory = (options: MemoryOptions = {}): Memory => {
  const entries = new Map<string, MemoryEntry>();
  const contentCounts = new Map<string, number>();
  const maxEntries =
    Number.isSafeInteger(options.maxEntries) && (options.maxEntries ?? 0) > 0
      ? (options.maxEntries as number)
      : 1000;
  const addContent = (content: string): void => {
    const normalized = normalizeQueryValue(content);
    contentCounts.set(normalized, (contentCounts.get(normalized) ?? 0) + 1);
  };
  const removeContent = (content: string): void => {
    const normalized = normalizeQueryValue(content);
    const count = contentCounts.get(normalized) ?? 0;
    if (count <= 1) contentCounts.delete(normalized);
    else contentCounts.set(normalized, count - 1);
  };

  return {
    store: (entry: MemoryEntry): void => {
      const storedEntry = cloneEntry(entry);
      const replaced = entries.get(storedEntry.id);
      if (replaced) removeContent(replaced.content);
      if (!entries.has(storedEntry.id) && entries.size >= maxEntries) {
        const oldestId = entries.keys().next().value as string | undefined;
        if (oldestId) {
          const oldest = entries.get(oldestId);
          if (oldest) removeContent(oldest.content);
          entries.delete(oldestId);
        }
      }
      entries.set(storedEntry.id, storedEntry);
      addContent(storedEntry.content);
    },
    retrieve: (query: MemoryQuery): MemoryEntry[] => {
      const keywords = query.keywords
        ?.map(normalizeQueryValue)
        .filter((keyword) => keyword.length > 0);
      if (query.keywords && keywords?.length === 0) return [];

      const results = Array.from(entries.values()).filter((entry) => {
        if (query.category && entry.category !== query.category) return false;
        if (query.tags && query.tags.length > 0) {
          const hasTag = query.tags.some((tag) => entry.tags.includes(tag));
          if (!hasTag) return false;
        }
        if (keywords && keywords.length > 0) {
          const text = normalizeQueryValue(
            `${entry.content} ${entry.tags.join(' ')}`
          );
          const hasKeyword = keywords.some((keyword) => text.includes(keyword));
          if (!hasKeyword) return false;
        }
        return true;
      });

      const limit = query.limit ?? results.length;
      return results.slice(0, limit).map(cloneEntry);
    },
    getById: (id: string): MemoryEntry | undefined => {
      const entry = entries.get(id);
      return entry ? cloneEntry(entry) : undefined;
    },
    getAll: (): MemoryEntry[] => Array.from(entries.values(), cloneEntry),
    hasContent: (content: string): boolean =>
      contentCounts.has(normalizeQueryValue(content)),
    clear: (): void => {
      entries.clear();
      contentCounts.clear();
    },
  };
};

export const createMemoryEntry = (
  category: MemoryCategory,
  content: string,
  tags: string[] = []
): MemoryEntry => {
  memoryCounter += 1;
  return {
    id: `mem-${memoryCounter}`,
    category,
    content,
    tags: [...tags],
    createdAt: new Date().toISOString(),
  };
};
