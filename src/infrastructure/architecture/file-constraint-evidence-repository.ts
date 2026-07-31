import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { Constraint, Assumption, Evidence } from '../../core/architecture-intelligence/constraint-evidence/types.js';
import type { ConstraintEvidenceRepository } from '../../core/architecture-intelligence/constraint-evidence/service.js';

const BASE_DIR = '.orivox/architecture/constraint-evidence';

const readDir = async <T>(dir: string, projectId: string): Promise<readonly T[]> => {
  const results: T[] = [];
  try {
    const files = await fs.readdir(dir);
    for (const file of files) {
      if (!file.endsWith('.json')) continue;
      try {
        const data = JSON.parse(await fs.readFile(path.join(dir, file), 'utf-8')) as T & { projectId: string };
        if (data.projectId === projectId) results.push(data as T);
      } catch { continue; }
    }
  } catch { return Object.freeze([]); }
  return Object.freeze(results);
};

export const createFileConstraintEvidenceRepository = (basePath: string): ConstraintEvidenceRepository => {
  const constraintsDir = path.join(basePath, BASE_DIR, 'constraints');
  const assumptionsDir = path.join(basePath, BASE_DIR, 'assumptions');
  const evidenceDir = path.join(basePath, BASE_DIR, 'evidence');

  const ensureDirs = () => Promise.all([
    fs.mkdir(constraintsDir, { recursive: true }),
    fs.mkdir(assumptionsDir, { recursive: true }),
    fs.mkdir(evidenceDir, { recursive: true }),
  ]);

  const filePath = (dir: string, id: string) => path.join(dir, `${id}.json`);
  const readFile = async <T>(dir: string, id: string): Promise<T | null> => {
    try { return JSON.parse(await fs.readFile(filePath(dir, id), 'utf-8')) as T; } catch { return null; }
  };

  return Object.freeze({
    saveConstraint: async (c: Constraint) => { await ensureDirs(); await fs.writeFile(filePath(constraintsDir, c.constraintId), JSON.stringify(c, null, 2), 'utf-8'); },
    loadConstraint: async (id: string) => readFile<Constraint>(constraintsDir, id),
    listConstraints: async (projectId: string) => readDir<Constraint>(constraintsDir, projectId),
    saveAssumption: async (a: Assumption) => { await ensureDirs(); await fs.writeFile(filePath(assumptionsDir, a.assumptionId), JSON.stringify(a, null, 2), 'utf-8'); },
    loadAssumption: async (id: string) => readFile<Assumption>(assumptionsDir, id),
    listAssumptions: async (projectId: string) => readDir<Assumption>(assumptionsDir, projectId),
    saveEvidence: async (e: Evidence) => { await ensureDirs(); await fs.writeFile(filePath(evidenceDir, e.evidenceId), JSON.stringify(e, null, 2), 'utf-8'); },
    loadEvidence: async (id: string) => readFile<Evidence>(evidenceDir, id),
    listEvidence: async (projectId: string) => readDir<Evidence>(evidenceDir, projectId),
  }) satisfies ConstraintEvidenceRepository;
};
