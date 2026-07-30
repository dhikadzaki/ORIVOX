import { mkdir, readFile, writeFile, unlink, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

export const createFileEntityRepository = <T extends { id: string }>(
  directory: string,
  validate?: (entity: T) => void
) => {
  const dir = resolve(directory);

  const ensureDir = async (): Promise<void> => {
    if (!existsSync(dir)) await mkdir(dir, { recursive: true });
  };

  const filePath = (id: string): string => join(dir, `${id}.json`);

  const save = async (entity: T): Promise<void> => {
    if (validate) validate(entity);
    await ensureDir();
    await writeFile(filePath(entity.id), JSON.stringify(entity, null, 2), 'utf-8');
  };

  const load = async (id: string): Promise<T | null> => {
    try {
      const data = await readFile(filePath(id), 'utf-8');
      const entity = JSON.parse(data) as T;
      if (validate) validate(entity);
      return entity;
    } catch {
      return null;
    }
  };

  const list = async (filter?: (entity: T) => boolean): Promise<readonly T[]> => {
    await ensureDir();
    let files: string[];
    try {
      files = await readdir(dir);
    } catch {
      return [];
    }
    const entities: T[] = [];
    for (const file of files) {
      if (!file.endsWith('.json')) continue;
      try {
        const data = await readFile(join(dir, file), 'utf-8');
        const entity = JSON.parse(data) as T;
        if (!filter || filter(entity)) entities.push(entity);
      } catch {
        continue;
      }
    }
    return entities;
  };

  const remove = async (id: string): Promise<boolean> => {
    try {
      await unlink(filePath(id));
      return true;
    } catch {
      return false;
    }
  };

  return { save, load, list, remove };
};
