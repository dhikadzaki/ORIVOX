import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { Stakeholder } from '../../core/architecture-intelligence/stakeholder-goal/types.js';
import type { StakeholderRepository } from '../../core/architecture-intelligence/stakeholder-goal/service.js';

const STAKEHOLDERS_DIR = '.orivox/architecture/stakeholders';

export const createFileStakeholderRepository = (basePath: string): StakeholderRepository => {
  const dir = path.join(basePath, STAKEHOLDERS_DIR);

  const ensureDir = async (): Promise<void> => {
    await fs.mkdir(dir, { recursive: true });
  };

  const filePath = (id: string): string => path.join(dir, `${id}.json`);

  const exists = async (id: string): Promise<boolean> => {
    try { await fs.access(filePath(id)); return true; } catch { return false; }
  };

  const load = async (id: string): Promise<Stakeholder | null> => {
    try { return JSON.parse(await fs.readFile(filePath(id), 'utf-8')) as Stakeholder; } catch { return null; }
  };

  const save = async (stakeholder: Stakeholder): Promise<void> => {
    await ensureDir();
    await fs.writeFile(filePath(stakeholder.stakeholderId), JSON.stringify(stakeholder, null, 2), 'utf-8');
  };

  const listByProject = async (projectId: string): Promise<readonly Stakeholder[]> => {
    await ensureDir();
    const results: Stakeholder[] = [];
    try {
      const files = await fs.readdir(dir);
      for (const file of files) {
        if (!file.endsWith('.json')) continue;
        try {
          const s = JSON.parse(await fs.readFile(path.join(dir, file), 'utf-8')) as Stakeholder;
          if (s.projectId === projectId) results.push(s);
        } catch { continue; }
      }
    } catch { return Object.freeze([]); }
    return Object.freeze(results);
  };

  const delete_ = async (id: string): Promise<boolean> => {
    try { await fs.unlink(filePath(id)); return true; } catch { return false; }
  };

  return Object.freeze({ exists, load, save, listByProject, delete: delete_ }) satisfies StakeholderRepository;
};
