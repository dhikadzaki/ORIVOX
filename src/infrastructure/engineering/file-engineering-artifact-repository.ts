import fs from 'node:fs';
import path from 'node:path';
import type { EngineeringArtifact, EngineeringArtifactId, EngineeringRunId } from '../../core/engineering/models.js';
import type { EngineeringArtifactRepository } from '../../core/engineering/repository-port.js';
import type { EngineeringResult } from '../../core/engineering/errors.js';
import { createEngineeringResult, createEngineeringErrorResult, createEngineeringError } from '../../core/engineering/errors.js';

const ARTIFACTS_DIR = '.orivox/engineering/artifacts';

export const createFileEngineeringArtifactRepository = (basePath: string): EngineeringArtifactRepository => {
  const artifactsDir = path.join(basePath, ARTIFACTS_DIR);

  const ensureDir = (): void => {
    fs.mkdirSync(artifactsDir, { recursive: true });
  };

  const artifactPath = (artifactId: EngineeringArtifactId): string =>
    path.join(artifactsDir, `${artifactId}.json`);

  const findById = (artifactId: EngineeringArtifactId): EngineeringResult<EngineeringArtifact> => {
    try {
      const data = fs.readFileSync(artifactPath(artifactId), 'utf-8');
      return createEngineeringResult(JSON.parse(data) as EngineeringArtifact);
    } catch {
      return createEngineeringErrorResult(
        createEngineeringError('ENGINEERING_ARTIFACT_NOT_FOUND', `Artifact not found: ${artifactId}`, undefined, 'FileEngineeringArtifactRepository'),
      );
    }
  };

  const save = (artifact: EngineeringArtifact): EngineeringResult<EngineeringArtifact> => {
    try {
      ensureDir();
      fs.writeFileSync(artifactPath(artifact.artifactId), JSON.stringify(artifact, null, 2), 'utf-8');
      return createEngineeringResult(artifact);
    } catch (err) {
      return createEngineeringErrorResult(
        createEngineeringError('ENGINEERING_ARTIFACT_NOT_FOUND', `Failed to save artifact: ${(err as Error).message}`, undefined, 'FileEngineeringArtifactRepository'),
      );
    }
  };

  const delete_ = (artifactId: EngineeringArtifactId): EngineeringResult<void> => {
    try {
      fs.unlinkSync(artifactPath(artifactId));
      return createEngineeringResult(undefined);
    } catch (err) {
      return createEngineeringErrorResult(
        createEngineeringError('ENGINEERING_ARTIFACT_NOT_FOUND', `Failed to delete artifact: ${(err as Error).message}`, undefined, 'FileEngineeringArtifactRepository'),
      );
    }
  };

  const findByRunId = (runId: EngineeringRunId): EngineeringResult<readonly EngineeringArtifact[]> => {
    const all = list();
    if (!all.ok || !all.value) return createEngineeringResult(Object.freeze([]));
    return createEngineeringResult(Object.freeze(all.value.filter(a => a.runId === runId)));
  };

  const findByKind = (kind: string): EngineeringResult<readonly EngineeringArtifact[]> => {
    const all = list();
    if (!all.ok || !all.value) return createEngineeringResult(Object.freeze([]));
    return createEngineeringResult(Object.freeze(all.value.filter(a => a.kind === kind)));
  };

  const list = (): EngineeringResult<readonly EngineeringArtifact[]> => {
    try {
      ensureDir();
      const files = fs.readdirSync(artifactsDir);
      const artifacts: EngineeringArtifact[] = files
        .filter(f => f.endsWith('.json'))
        .map(f => {
          try {
            const data = fs.readFileSync(path.join(artifactsDir, f), 'utf-8');
            return JSON.parse(data) as EngineeringArtifact;
          } catch {
            return null;
          }
        })
        .filter((a): a is EngineeringArtifact => a !== null);
      return createEngineeringResult(Object.freeze(artifacts));
    } catch {
      return createEngineeringResult(Object.freeze([]));
    }
  };

  return Object.freeze({
    findById,
    save,
    delete: delete_,
    findByRunId,
    findByKind,
  });
};
