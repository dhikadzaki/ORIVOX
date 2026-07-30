export class DomainValidationError extends Error {
  readonly path: string;
  constructor(message: string, path = '$') {
    super(`${path}: ${message}`);
    this.name = 'DomainValidationError';
    this.path = path;
  }
}

const fail = (path: string, message: string): never => {
  throw new DomainValidationError(message, path);
};

const isString = (v: unknown): v is string => typeof v === 'string';

const isNonBlank = (v: unknown): v is string => isString(v) && v.trim().length > 0;

const isFinite = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v);

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const asRec = (v: unknown, path: string): Record<string, unknown> => {
  if (!isObject(v)) fail(path, 'must be an object');
  return v as Record<string, unknown>;
};

const PROVENANCE_ORIGINS = ['user-stated', 'deterministic', 'ai-suggested', 'imported'] as const;
const REQ_TYPES = ['functional', 'non-functional', 'business', 'constraint', 'assumption'] as const;
const REQ_STATUSES = ['proposed', 'accepted', 'verified', 'deferred'] as const;
const RISK_SEV = ['high', 'medium', 'low'] as const;
const CONST_TYPES = ['technology', 'budget', 'schedule', 'compliance', 'other'] as const;
const MODALITIES = ['must', 'should', 'may', 'unspecified'] as const;

const hasEnum = (v: unknown, values: readonly string[]): boolean =>
  typeof v === 'string' && values.includes(v);

const expectEnum = (r: Record<string, unknown>, key: string, values: readonly string[], path: string): void => {
  if (!hasEnum(r[key], values)) fail(`${path}.${key}`, 'has an invalid value');
};

const expectNonBlank = (r: Record<string, unknown>, key: string, path: string): void => {
  if (!isNonBlank(r[key])) fail(`${path}.${key}`, 'is required');
};

const expectString = (r: Record<string, unknown>, key: string, path: string): void => {
  if (r[key] !== undefined && !isString(r[key])) fail(`${path}.${key}`, 'must be a string');
};

const expectBool = (r: Record<string, unknown>, key: string, path: string): void => {
  if (typeof r[key] !== 'boolean') fail(`${path}.${key}`, 'must be a boolean');
};

const expectArray = (r: Record<string, unknown>, key: string, path: string): void => {
  if (!Array.isArray(r[key])) fail(`${path}.${key}`, 'must be an array');
};

export const validateProvenance = (v: unknown, path = '$.provenance'): void => {
  const r = asRec(v, path);
  expectEnum(r, 'origin', PROVENANCE_ORIGINS, path);
  const conf = r.confidence;
  if (!isFinite(conf) || conf < 0 || conf > 1) fail(`${path}.confidence`, 'must be a number between 0 and 1');
  expectString(r, 'provider', path);
  expectString(r, 'model', path);
};

export const validateActor = (v: unknown, path = '$'): void => {
  const r = asRec(v, path);
  expectNonBlank(r, 'id', path);
  expectNonBlank(r, 'name', path);
  expectString(r, 'description', path);
  validateProvenance(r.provenance, `${path}.provenance`);
};

export const validateStakeholder = (v: unknown, path = '$'): void => {
  const r = asRec(v, path);
  expectNonBlank(r, 'id', path);
  expectNonBlank(r, 'name', path);
  expectString(r, 'role', path);
  validateProvenance(r.provenance, `${path}.provenance`);
};

export const validateBusinessRule = (v: unknown, path = '$'): void => {
  const r = asRec(v, path);
  expectNonBlank(r, 'id', path);
  expectNonBlank(r, 'description', path);
  validateProvenance(r.provenance, `${path}.provenance`);
};

export const validateConstraint = (v: unknown, path = '$'): void => {
  const r = asRec(v, path);
  expectNonBlank(r, 'id', path);
  expectNonBlank(r, 'description', path);
  expectEnum(r, 'constraintType', CONST_TYPES, path);
  validateProvenance(r.provenance, `${path}.provenance`);
};

export const validateEntity = (v: unknown, path = '$'): void => {
  const r = asRec(v, path);
  expectNonBlank(r, 'id', path);
  expectNonBlank(r, 'name', path);
  expectString(r, 'description', path);
  validateProvenance(r.provenance, `${path}.provenance`);
};

export const validateBoundedContext = validateEntity;

export const validateDomainEvent = validateEntity;

export const validateRisk = (v: unknown, path = '$'): void => {
  const r = asRec(v, path);
  expectNonBlank(r, 'id', path);
  expectNonBlank(r, 'description', path);
  expectEnum(r, 'severity', RISK_SEV, path);
  validateProvenance(r.provenance, `${path}.provenance`);
};

export const validateRequirement = (v: unknown, path = '$'): void => {
  const r = asRec(v, path);
  expectNonBlank(r, 'id', path);
  expectEnum(r, 'type', REQ_TYPES, path);
  expectEnum(r, 'status', REQ_STATUSES, path);
  expectNonBlank(r, 'description', path);
  expectEnum(r, 'modality', MODALITIES, path);
  expectArray(r, 'actorIds', path);
  expectArray(r, 'entityIds', path);
  validateProvenance(r.provenance, `${path}.provenance`);
};

export const validateClarificationQuestion = (v: unknown, path = '$'): void => {
  const r = asRec(v, path);
  expectNonBlank(r, 'id', path);
  expectNonBlank(r, 'question', path);
  expectNonBlank(r, 'section', path);
  expectBool(r, 'required', path);
  validateProvenance(r.provenance, `${path}.provenance`);
};

export const validateDomainAnalysis = (v: unknown, path = '$'): void => {
  const r = asRec(v, path);
  const meta = asRec(r.metadata, `${path}.metadata`);
  if (meta.schemaVersion !== 1) fail(`${path}.metadata.schemaVersion`, 'must be 1');
  expectNonBlank(meta, 'analysisId', `${path}.metadata`);

  expectArray(r, 'actors', path);
  expectArray(r, 'stakeholders', path);
  expectArray(r, 'requirements', path);
  expectArray(r, 'businessRules', path);
  expectArray(r, 'constraints', path);
  expectArray(r, 'entities', path);
  expectArray(r, 'boundedContexts', path);
  expectArray(r, 'domainEvents', path);
  expectArray(r, 'risks', path);
  expectArray(r, 'clarificationQuestions', path);

  (r.actors as unknown[]).forEach((item, i) => validateActor(item, `${path}.actors[${i}]`));
  (r.stakeholders as unknown[]).forEach((item, i) => validateStakeholder(item, `${path}.stakeholders[${i}]`));
  (r.requirements as unknown[]).forEach((item, i) => validateRequirement(item, `${path}.requirements[${i}]`));
  (r.businessRules as unknown[]).forEach((item, i) => validateBusinessRule(item, `${path}.businessRules[${i}]`));
  (r.constraints as unknown[]).forEach((item, i) => validateConstraint(item, `${path}.constraints[${i}]`));
  (r.entities as unknown[]).forEach((item, i) => validateEntity(item, `${path}.entities[${i}]`));
  (r.boundedContexts as unknown[]).forEach((item, i) => validateBoundedContext(item, `${path}.boundedContexts[${i}]`));
  (r.domainEvents as unknown[]).forEach((item, i) => validateDomainEvent(item, `${path}.domainEvents[${i}]`));
  (r.risks as unknown[]).forEach((item, i) => validateRisk(item, `${path}.risks[${i}]`));
  (r.clarificationQuestions as unknown[]).forEach((item, i) => validateClarificationQuestion(item, `${path}.clarificationQuestions[${i}]`));
};
