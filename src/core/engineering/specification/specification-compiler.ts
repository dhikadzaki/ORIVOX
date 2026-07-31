import { ENGINEERING_SCHEMA_VERSION, createEngineeringMetadata } from '../models.js';
import type { EngineeringSpecification, FunctionalScope, TechnicalScope, AffectedComponent, RequiredContract, DataChange, ApiChange, InfrastructureChange, SecurityRequirement, OperationalRequirement, CompatibilityRequirement, MigrationRequirement, TestRequirement, DocRequirement, OutOfScope, Assumption, UnresolvedQuestion } from './specification-models.js';
import { createSpecificationId, createFunctionalScope, createTechnicalScope } from './specification-models.js';
import { createEngineeringResult, createEngineeringErrorResult, createEngineeringError, createEngineeringWarning, type EngineeringResult, type EngineeringWarning } from '../errors.js';

export type CompileSpecificationInput = Readonly<{
  name: string;
  projectId: string;
  architectureArtifactRef?: string;
  blueprintRef?: string;
  roadmapRef?: string;
  functionalScope: FunctionalScope;
  technicalScope: TechnicalScope;
  affectedComponents?: readonly AffectedComponent[];
  requiredContracts?: readonly RequiredContract[];
  dataChanges?: readonly DataChange[];
  apiChanges?: readonly ApiChange[];
  infrastructureChanges?: readonly InfrastructureChange[];
  securityRequirements?: readonly SecurityRequirement[];
  operationalRequirements?: readonly OperationalRequirement[];
  compatibilityRequirements?: readonly CompatibilityRequirement[];
  migrationRequirements?: readonly MigrationRequirement[];
  testRequirements?: readonly TestRequirement[];
  documentationRequirements?: readonly DocRequirement[];
  acceptanceCriteria?: readonly string[];
  outOfScope?: readonly OutOfScope[];
  assumptions?: readonly Assumption[];
  unresolvedQuestions?: readonly UnresolvedQuestion[];
  metadata?: Record<string, string | number | boolean | null>;
  timestamp?: string;
}>;

export type SpecificationCompiler = Readonly<{
  compile(input: CompileSpecificationInput): EngineeringResult<EngineeringSpecification>;
  validate(spec: EngineeringSpecification): EngineeringResult<EngineeringSpecification>;
  detectAmbiguity(spec: EngineeringSpecification): EngineeringResult<readonly string[]>;
  detectContradiction(spec: EngineeringSpecification): EngineeringResult<readonly string[]>;
}>;

export const createSpecificationCompiler = (): SpecificationCompiler => {
  const compile = (input: CompileSpecificationInput): EngineeringResult<EngineeringSpecification> => {
    const warnings: EngineeringWarning[] = [];
    const timestamp = input.timestamp ?? new Date().toISOString();

    if (!input.name || input.name.trim().length === 0) {
      return createEngineeringErrorResult(
        createEngineeringError('ENGINEERING_SPECIFICATION_INVALID', 'Specification name is required', undefined, 'SpecificationCompiler'),
      );
    }
    if (!input.projectId) {
      return createEngineeringErrorResult(
        createEngineeringError('ENGINEERING_SPECIFICATION_INVALID', 'Project ID is required', undefined, 'SpecificationCompiler'),
      );
    }
    if (!input.functionalScope.description || input.functionalScope.description.trim().length === 0) {
      return createEngineeringErrorResult(
        createEngineeringError('ENGINEERING_SPECIFICATION_INVALID', 'Functional scope description is required', undefined, 'SpecificationCompiler'),
      );
    }

    if (input.affectedComponents && input.affectedComponents.some(c => c.risk === 'high' && c.changeType === 'delete')) {
      warnings.push(createEngineeringWarning('HIGH_RISK_DELETE', `High-risk delete component: ${input.affectedComponents.filter(c => c.risk === 'high' && c.changeType === 'delete').map(c => c.name).join(', ')}`, 'SpecificationCompiler'));
    }

    const spec: EngineeringSpecification = Object.freeze({
      schemaVersion: ENGINEERING_SCHEMA_VERSION,
      specificationId: createSpecificationId(),
      name: input.name.trim(),
      version: '1.0.0',
      phase: 'draft',
      projectId: input.projectId,
      architectureArtifactRef: input.architectureArtifactRef,
      blueprintRef: input.blueprintRef,
      roadmapRef: input.roadmapRef,
      functionalScope: createFunctionalScope(input.functionalScope),
      technicalScope: createTechnicalScope(input.technicalScope),
      affectedComponents: input.affectedComponents ? Object.freeze(input.affectedComponents.map(c => Object.freeze({ ...c }))) : Object.freeze([]),
      requiredContracts: input.requiredContracts ? Object.freeze(input.requiredContracts.map(c => Object.freeze({ ...c }))) : Object.freeze([]),
      dataChanges: input.dataChanges ? Object.freeze(input.dataChanges.map(c => Object.freeze({ ...c }))) : Object.freeze([]),
      apiChanges: input.apiChanges ? Object.freeze(input.apiChanges.map(c => Object.freeze({ ...c }))) : Object.freeze([]),
      infrastructureChanges: input.infrastructureChanges ? Object.freeze(input.infrastructureChanges.map(c => Object.freeze({ ...c }))) : Object.freeze([]),
      securityRequirements: input.securityRequirements ? Object.freeze(input.securityRequirements.map(r => Object.freeze({ ...r }))) : Object.freeze([]),
      operationalRequirements: input.operationalRequirements ? Object.freeze(input.operationalRequirements.map(r => Object.freeze({ ...r }))) : Object.freeze([]),
      compatibilityRequirements: input.compatibilityRequirements ? Object.freeze(input.compatibilityRequirements.map(r => Object.freeze({ ...r }))) : Object.freeze([]),
      migrationRequirements: input.migrationRequirements ? Object.freeze(input.migrationRequirements.map(r => Object.freeze({ ...r }))) : Object.freeze([]),
      testRequirements: input.testRequirements ? Object.freeze(input.testRequirements.map(r => Object.freeze({ ...r }))) : Object.freeze([]),
      documentationRequirements: input.documentationRequirements ? Object.freeze(input.documentationRequirements.map(r => Object.freeze({ ...r }))) : Object.freeze([]),
      acceptanceCriteria: input.acceptanceCriteria ? Object.freeze([...input.acceptanceCriteria]) : Object.freeze([]),
      outOfScope: input.outOfScope ? Object.freeze(input.outOfScope.map(o => Object.freeze({ ...o }))) : Object.freeze([]),
      assumptions: input.assumptions ? Object.freeze(input.assumptions.map(a => Object.freeze({ ...a }))) : Object.freeze([]),
      unresolvedQuestions: input.unresolvedQuestions ? Object.freeze(input.unresolvedQuestions.map(q => Object.freeze({ ...q }))) : Object.freeze([]),
      createdAt: timestamp,
      updatedAt: timestamp,
      metadata: input.metadata ? createEngineeringMetadata(input.metadata as Record<string, string | number | boolean | null>) : createEngineeringMetadata(),
    });

    return createEngineeringResult(spec, warnings);
  };

  const validate = (spec: EngineeringSpecification): EngineeringResult<EngineeringSpecification> => {
    const warnings: EngineeringWarning[] = [];

    if (!spec.specificationId) {
      return createEngineeringErrorResult(
        createEngineeringError('ENGINEERING_SPECIFICATION_INVALID', 'Specification must have an ID', undefined, 'SpecificationCompiler'),
      );
    }

    if (spec.functionalScope.acceptanceCriteria.length === 0) {
      warnings.push(createEngineeringWarning('NO_ACCEPTANCE_CRITERIA', 'Specification has no acceptance criteria', 'SpecificationCompiler'));
    }

    if (spec.outOfScope.length === 0) {
      warnings.push(createEngineeringWarning('NO_OUT_OF_SCOPE', 'Specification has no out-of-scope items', 'SpecificationCompiler'));
    }

    return createEngineeringResult(spec, warnings);
  };

  const detectAmbiguity = (spec: EngineeringSpecification): EngineeringResult<readonly string[]> => {
    const findings: string[] = [];

    if (spec.functionalScope.features.some(f => f.includes('etc') || f.includes('and/or') || f.includes('TBD'))) {
      findings.push('Functional scope features contain ambiguous terms: etc, and/or, TBD');
    }

    if (spec.acceptanceCriteria.some(a => a.includes('should') && a.includes('eventually'))) {
      findings.push('Acceptance criteria contain vague temporal terms: should eventually');
    }

    if (spec.technicalScope.components.some(c => c.includes('etc') || c.includes('TBD'))) {
      findings.push('Technical scope components contain ambiguous terms');
    }

    if (spec.unresolvedQuestions.some(q => q.priority === 'blocking')) {
      findings.push(`Specification has ${spec.unresolvedQuestions.filter(q => q.priority === 'blocking').length} blocking unresolved questions`);
    }

    return createEngineeringResult(Object.freeze(findings));
  };

  const detectContradiction = (spec: EngineeringSpecification): EngineeringResult<readonly string[]> => {
    const findings: string[] = [];

    const apiChanges = spec.apiChanges;
    for (const change of apiChanges) {
      if (change.changeType === 'delete' && change.backwardCompatible) {
        findings.push(`API change contradiction: ${change.endpoint} is deleted but flagged as backward compatible`);
      }
    }

    const dataChanges = spec.dataChanges;
    for (const change of dataChanges) {
      if (change.changeType === 'delete' && change.backwardCompatible) {
        findings.push(`Data change contradiction: ${change.entity} is deleted but flagged as backward compatible`);
      }
    }

    if (spec.outOfScope.length > 0 && spec.assumptions.length === 0) {
      findings.push('Out-of-scope items defined but no assumptions documented');
    }

    return createEngineeringResult(Object.freeze(findings));
  };

  return Object.freeze({
    compile,
    validate,
    detectAmbiguity,
    detectContradiction,
  });
};
