import { ENGINEERING_SCHEMA_VERSION, createEngineeringMetadata } from '../models.js';
import { type GeneratedCodeArtifact, type CodeGenerationRequest, type CodeSyntaxValidation, type ForbiddenConstruct, createGenerationId } from './generation-models.js';
import type { EngineeringResult } from '../errors.js';
import { createEngineeringResult, createEngineeringErrorResult, createEngineeringError } from '../errors.js';

const FORBIDDEN_PATTERNS: readonly { pattern: RegExp; reason: string }[] = Object.freeze([
  { pattern: /process\.env\./g, reason: 'Direct environment variable access' },
  { pattern: /require\(['"](\.\.\/)*\.env/gi, reason: 'Direct env file require' },
  { pattern: /fs\.writeFileSync/g, reason: 'Direct file write in generated code' },
  { pattern: /eval\s*\(/g, reason: 'eval is forbidden' },
  { pattern: /new Function\s*\(/g, reason: 'new Function is forbidden' },
  { pattern: /child_process/g, reason: 'Child process execution is forbidden' },
  { pattern: /execSync/g, reason: 'Synchronous exec is forbidden' },
  { pattern: /spawnSync/g, reason: 'Synchronous spawn is forbidden' },
]);

export type CodeGenerationService = Readonly<{
  validateRequest(request: CodeGenerationRequest): EngineeringResult<CodeGenerationRequest>;
  validateGeneratedCode(code: string): EngineeringResult<CodeSyntaxValidation>;
  detectForbiddenConstructs(code: string): EngineeringResult<readonly ForbiddenConstruct[]>;
  detectNonExistingApi(code: string, knownApis: readonly string[]): EngineeringResult<readonly string[]>;
  createArtifact(request: CodeGenerationRequest, sourceCode: string, provenance: string, providerModel?: string, tokenCount?: number): EngineeringResult<GeneratedCodeArtifact>;
}>;

export const createCodeGenerationService = (): CodeGenerationService => {
  const validateRequest = (request: CodeGenerationRequest): EngineeringResult<CodeGenerationRequest> => {
    if (!request.specification || request.specification.trim().length === 0) {
      return createEngineeringErrorResult(
        createEngineeringError('SOURCE_GENERATION_FAILED', 'Generation specification is required', undefined, 'CodeGenerationService'),
      );
    }
    if (!request.targetFilePath || request.targetFilePath.trim().length === 0) {
      return createEngineeringErrorResult(
        createEngineeringError('SOURCE_GENERATION_FAILED', 'Target file path is required', undefined, 'CodeGenerationService'),
      );
    }
    if (!request.language || request.language.trim().length === 0) {
      return createEngineeringErrorResult(
        createEngineeringError('SOURCE_GENERATION_FAILED', 'Language is required', undefined, 'CodeGenerationService'),
      );
    }
    return createEngineeringResult(request);
  };

  const validateGeneratedCode = (code: string): EngineeringResult<CodeSyntaxValidation> => {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (!code || code.trim().length === 0) {
      errors.push('Generated code is empty');
    }

    const constructs = detectForbiddenConstructsInternal(code);
    for (const c of constructs) {
      warnings.push(`Forbidden construct: ${c.reason} at pattern: ${c.pattern}`);
    }

    return createEngineeringResult(Object.freeze({
      valid: errors.length === 0,
      errors: Object.freeze(errors),
      warnings: Object.freeze(warnings),
    }));
  };

  const detectForbiddenConstructs = (code: string): EngineeringResult<readonly ForbiddenConstruct[]> => {
    return createEngineeringResult(detectForbiddenConstructsInternal(code));
  };

  const detectNonExistingApi = (code: string, knownApis: readonly string[]): EngineeringResult<readonly string[]> => {
    const findings: string[] = [];
    const importMatches = code.matchAll(/from\s+['"]([^'"]+)['"]/g);
    for (const match of importMatches) {
      const modulePath = match[1];
      if (modulePath.startsWith('.') || modulePath.startsWith('/')) continue;
      if (!knownApis.includes(modulePath) && !modulePath.startsWith('node:')) {
        findings.push(`Import from unknown module: ${modulePath}`);
      }
    }
    return createEngineeringResult(Object.freeze(findings));
  };

  const createArtifact = (
    request: CodeGenerationRequest,
    sourceCode: string,
    provenance: string,
    providerModel?: string,
    tokenCount?: number,
  ): EngineeringResult<GeneratedCodeArtifact> => {
    const artifact: GeneratedCodeArtifact = Object.freeze({
      schemaVersion: ENGINEERING_SCHEMA_VERSION,
      generationId: createGenerationId(),
      targetFilePath: request.targetFilePath,
      language: request.language,
      framework: request.framework,
      sourceCode,
      checksum: `gen-${Buffer.from(sourceCode).length}-${sourceCode.length}`,
      provenance,
      providerModel,
      tokenCount,
      createdAt: new Date().toISOString(),
      metadata: request.metadata ? createEngineeringMetadata(request.metadata as Record<string, string | number | boolean | null>) : createEngineeringMetadata(),
    });

    return createEngineeringResult(artifact);
  };

  return Object.freeze({
    validateRequest,
    validateGeneratedCode,
    detectForbiddenConstructs,
    detectNonExistingApi,
    createArtifact,
  });
};

function detectForbiddenConstructsInternal(code: string): readonly ForbiddenConstruct[] {
  const findings: ForbiddenConstruct[] = [];
  for (const pattern of FORBIDDEN_PATTERNS) {
    const matches = code.match(pattern.pattern);
    if (matches) {
      findings.push(Object.freeze({ pattern: pattern.pattern.source, reason: pattern.reason }));
    }
  }
  return Object.freeze(findings);
}
