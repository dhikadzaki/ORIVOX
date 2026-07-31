import fs from 'node:fs';
import path from 'node:path';
import type { EngineeringRun, EngineeringRunId, EngineeringProjectId } from '../../core/engineering/models.js';
import type { EngineeringRunRepository } from '../../core/engineering/repository-port.js';
import type { EngineeringResult } from '../../core/engineering/errors.js';
import { createEngineeringResult, createEngineeringErrorResult, createEngineeringError } from '../../core/engineering/errors.js';

const RUNS_DIR = '.orivox/engineering/runs';

export const createFileEngineeringRunRepository = (basePath: string): EngineeringRunRepository => {
  const runsDir = path.join(basePath, RUNS_DIR);

  const ensureDir = (): void => {
    fs.mkdirSync(runsDir, { recursive: true });
  };

  const runPath = (runId: EngineeringRunId): string =>
    path.join(runsDir, `${runId}.json`);

  const findById = (runId: EngineeringRunId): EngineeringResult<EngineeringRun> => {
    try {
      const data = fs.readFileSync(runPath(runId), 'utf-8');
      return createEngineeringResult(JSON.parse(data) as EngineeringRun);
    } catch {
      return createEngineeringErrorResult(
        createEngineeringError('ENGINEERING_RUN_NOT_FOUND', `Run not found: ${runId}`, undefined, 'FileEngineeringRunRepository'),
      );
    }
  };

  const save = (run: EngineeringRun): EngineeringResult<EngineeringRun> => {
    try {
      ensureDir();
      fs.writeFileSync(runPath(run.runId), JSON.stringify(run, null, 2), 'utf-8');
      return createEngineeringResult(run);
    } catch (err) {
      return createEngineeringErrorResult(
        createEngineeringError('ENGINEERING_RUN_NOT_FOUND', `Failed to save run: ${(err as Error).message}`, undefined, 'FileEngineeringRunRepository'),
      );
    }
  };

  const delete_ = (runId: EngineeringRunId): EngineeringResult<void> => {
    try {
      fs.unlinkSync(runPath(runId));
      return createEngineeringResult(undefined);
    } catch (err) {
      return createEngineeringErrorResult(
        createEngineeringError('ENGINEERING_RUN_NOT_FOUND', `Failed to delete run: ${(err as Error).message}`, undefined, 'FileEngineeringRunRepository'),
      );
    }
  };

  const findByProjectId = (projectId: EngineeringProjectId): EngineeringResult<readonly EngineeringRun[]> => {
    const all = list();
    if (!all.ok || !all.value) return createEngineeringResult(Object.freeze([]));
    return createEngineeringResult(Object.freeze(all.value.filter(r => r.projectId === projectId)));
  };

  const list = (): EngineeringResult<readonly EngineeringRun[]> => {
    try {
      ensureDir();
      const files = fs.readdirSync(runsDir);
      const runs: EngineeringRun[] = files
        .filter(f => f.endsWith('.json'))
        .map(f => {
          try {
            const data = fs.readFileSync(path.join(runsDir, f), 'utf-8');
            return JSON.parse(data) as EngineeringRun;
          } catch {
            return null;
          }
        })
        .filter((r): r is EngineeringRun => r !== null);
      return createEngineeringResult(Object.freeze(runs));
    } catch {
      return createEngineeringResult(Object.freeze([]));
    }
  };

  return Object.freeze({
    findById,
    save,
    delete: delete_,
    findByProjectId,
    list,
  });
};
