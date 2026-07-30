import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { Mission } from '../../core/mission/models.js';
import type { MissionRepository } from '../../core/mission/repository-port.js';

const BASE_DIR = '.orivox/missions';

export const createFileMissionRepository = (basePath: string): MissionRepository => {
  const dir = path.join(basePath, BASE_DIR);

  const filePath = (missionId: string): string => path.join(dir, `${missionId}.json`);

  const ensureDir = async (): Promise<void> => {
    await fs.mkdir(dir, { recursive: true });
  };

  const save = async (mission: Mission): Promise<void> => {
    await ensureDir();
    await fs.writeFile(filePath(mission.missionId), JSON.stringify(mission, null, 2), 'utf-8');
  };

  const findById = async (missionId: string): Promise<Mission | null> => {
    try {
      const data = await fs.readFile(filePath(missionId), 'utf-8');
      return JSON.parse(data) as Mission;
    } catch {
      return null;
    }
  };

  const findByOrganization = async (organizationId: string): Promise<readonly Mission[]> => {
    await ensureDir();
    const results: Mission[] = [];
    try {
      const files = await fs.readdir(dir);
      for (const file of files) {
        if (!file.endsWith('.json')) continue;
        try {
          const mission: Mission = JSON.parse(await fs.readFile(path.join(dir, file), 'utf-8'));
          if (mission.scope.organizationId === organizationId) results.push(mission);
        } catch { continue; }
      }
    } catch { /* empty dir */ }
    return Object.freeze(results);
  };

  const findByOwner = async (ownerId: string): Promise<readonly Mission[]> => {
    await ensureDir();
    const results: Mission[] = [];
    try {
      const files = await fs.readdir(dir);
      for (const file of files) {
        if (!file.endsWith('.json')) continue;
        try {
          const mission: Mission = JSON.parse(await fs.readFile(path.join(dir, file), 'utf-8'));
          if (mission.owner.entityId === ownerId) results.push(mission);
        } catch { continue; }
      }
    } catch { /* empty dir */ }
    return Object.freeze(results);
  };

  const delete_ = async (missionId: string): Promise<boolean> => {
    try {
      await fs.unlink(filePath(missionId));
      return true;
    } catch {
      return false;
    }
  };

  return { save, findById, findByOrganization, findByOwner, delete: delete_ };
};
