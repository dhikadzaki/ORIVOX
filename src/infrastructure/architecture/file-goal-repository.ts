import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { Goal } from '../../core/architecture-intelligence/stakeholder-goal/types.js';
import type { GoalRepository } from '../../core/architecture-intelligence/stakeholder-goal/service.js';

const GOALS_DIR = '.orivox/architecture/goals';

export const createFileGoalRepository = (basePath: string): GoalRepository => {
  const dir = path.join(basePath, GOALS_DIR);

  const ensureDir = async (): Promise<void> => {
    await fs.mkdir(dir, { recursive: true });
  };

  const filePath = (id: string): string => path.join(dir, `${id}.json`);

  const exists = async (id: string): Promise<boolean> => {
    try { await fs.access(filePath(id)); return true; } catch { return false; }
  };

  const load = async (id: string): Promise<Goal | null> => {
    try { return JSON.parse(await fs.readFile(filePath(id), 'utf-8')) as Goal; } catch { return null; }
  };

  const save = async (goal: Goal): Promise<void> => {
    await ensureDir();
    await fs.writeFile(filePath(goal.goalId), JSON.stringify(goal, null, 2), 'utf-8');
  };

  const listByProject = async (projectId: string): Promise<readonly Goal[]> => {
    await ensureDir();
    const results: Goal[] = [];
    try {
      const files = await fs.readdir(dir);
      for (const file of files) {
        if (!file.endsWith('.json')) continue;
        try {
          const g = JSON.parse(await fs.readFile(path.join(dir, file), 'utf-8')) as Goal;
          if (g.projectId === projectId) results.push(g);
        } catch { continue; }
      }
    } catch { return Object.freeze([]); }
    return Object.freeze(results);
  };

  const delete_ = async (id: string): Promise<boolean> => {
    try { await fs.unlink(filePath(id)); return true; } catch { return false; }
  };

  return Object.freeze({ exists, load, save, listByProject, delete: delete_ }) satisfies GoalRepository;
};
