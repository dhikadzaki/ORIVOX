import { ENGINEERING_SCHEMA_VERSION, createEngineeringMetadata } from '../models.js';
import { type BuildResult, type BuildProfile, createBuildId } from './build-models.js';
import type { EngineeringResult } from '../errors.js';
import { createEngineeringResult } from '../errors.js';

export type BuildService = Readonly<{
  createBuildResult(success: boolean, profile: BuildProfile, typecheckPassed: boolean, lintPassed: boolean, compilePassed: boolean, errors: readonly string[], warnings: readonly string[], durationMs: number): EngineeringResult<BuildResult>;
  categorizeErrors(errors: readonly string[]): EngineeringResult<{ compiler: readonly string[]; linter: readonly string[]; typeErrors: readonly string[]; other: readonly string[] }>;
}>;

export const createBuildService = (): BuildService => {
  const createBuildResult = (
    success: boolean,
    profile: BuildProfile,
    typecheckPassed: boolean,
    lintPassed: boolean,
    compilePassed: boolean,
    errors: readonly string[],
    warnings: readonly string[],
    durationMs: number,
  ): EngineeringResult<BuildResult> => {
    const result: BuildResult = Object.freeze({
      schemaVersion: ENGINEERING_SCHEMA_VERSION,
      buildId: createBuildId(),
      success,
      profile,
      typecheckPassed,
      lintPassed,
      compilePassed,
      errors: Object.freeze([...errors]),
      warnings: Object.freeze([...warnings]),
      durationMs,
      timestamp: new Date().toISOString(),
      metadata: createEngineeringMetadata(),
    });

    return createEngineeringResult(result);
  };

  const categorizeErrors = (errors: readonly string[]): EngineeringResult<{ compiler: readonly string[]; linter: readonly string[]; typeErrors: readonly string[]; other: readonly string[] }> => {
    const compiler: string[] = [];
    const linter: string[] = [];
    const typeErrors: string[] = [];
    const other: string[] = [];

    for (const err of errors) {
      if (err.includes('TS') && (err.includes('error TS') || err.includes('TS2304') || err.includes('TS2322'))) {
        typeErrors.push(err);
      } else if (err.includes('eslint') || err.includes('lint')) {
        linter.push(err);
      } else if (err.includes('Error') || err.includes('error:')) {
        compiler.push(err);
      } else {
        other.push(err);
      }
    }

    return createEngineeringResult(Object.freeze({
      compiler: Object.freeze(compiler),
      linter: Object.freeze(linter),
      typeErrors: Object.freeze(typeErrors),
      other: Object.freeze(other),
    }));
  };

  return Object.freeze({ createBuildResult, categorizeErrors });
};
