import { isDeepStrictEqual } from 'node:util';

import { createRequirementsAnalysisId } from './requirements-id.js';
import type {
  AnalysisItem,
  ClarificationQuestion,
  ConfirmationState,
  EvidenceReference,
  ItemProvenance,
  ProvenanceKind,
  RequirementItem,
  RequirementsAnalysis,
  RequirementsSection,
} from './requirements.types.js';
import type {
  RequirementsSession,
  RequirementsSessionMode,
  RequirementsSessionStatus,
  RequirementsSessionTurn,
  RequirementsSessionTurnKind,
} from './session.types.js';

const MAX_INPUT_BYTES = 32 * 1024;
const MAX_VALUE_LENGTH = 4_096;
const MAX_ITEMS_PER_SECTION = 100;
const MAX_TOTAL_ITEMS = 500;
const MAX_EVIDENCE_PER_ITEM = 20;
const MAX_REFERENCES_PER_ITEM = 50;
const MAX_SESSION_TURNS = 50;

const ANALYSIS_STATUSES = new Set([
  'COMPLETE',
  'PARTIAL',
  'NEEDS_CLARIFICATION',
  'OUT_OF_SCOPE',
]);
const ANALYSIS_MODES = new Set([
  'DETERMINISTIC',
  'AI_ENRICHED',
  'DETERMINISTIC_FALLBACK',
]);
const SESSION_MODES = new Set<RequirementsSessionMode>([
  'DETERMINISTIC',
  'AI_ALLOWED',
]);
const SESSION_STATUSES = new Set<RequirementsSessionStatus>([
  'ACTIVE',
  'COMPLETE',
]);
const SESSION_TURN_KINDS = new Set<RequirementsSessionTurnKind>([
  'DESCRIPTION',
  'ANSWER',
]);
const PROVENANCE_KINDS = new Set<ProvenanceKind>([
  'USER_EXPLICIT',
  'DETERMINISTIC_INFERENCE',
  'AI_SUGGESTION',
]);
const CONFIRMATION_STATES = new Set<ConfirmationState>([
  'CONFIRMED',
  'UNCONFIRMED',
]);
const MODALITIES = new Set(['MUST', 'SHOULD', 'MAY', 'UNSPECIFIED']);
const REQUIREMENTS_SECTIONS = new Set<RequirementsSection>([
  'scope',
  'projectGoal',
  'problemStatement',
  'stakeholders',
  'actors',
  'functionalRequirements',
  'nonFunctionalRequirements',
  'businessRules',
  'constraints',
  'assumptions',
  'entities',
  'boundedContexts',
  'domainEvents',
  'risks',
  'ambiguities',
  'clarificationQuestions',
]);
const ID_PATTERN = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u;
const PROVIDER_PATTERN = /^[A-Za-z][A-Za-z0-9-]*$/u;
const FORBIDDEN_CONTROL_CHARACTERS =
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/u;

type UnknownRecord = Record<string, unknown>;

export class RequirementsValidationError extends Error {
  readonly path: string;

  constructor(message: string, path = '$') {
    super(`${path}: ${message}`);
    this.name = 'RequirementsValidationError';
    this.path = path;
  }
}

const fail = (path: string, message: string): never => {
  throw new RequirementsValidationError(message, path);
};

const assertAcyclic = (
  value: unknown,
  path = '$',
  ancestors = new Set<object>()
): void => {
  if (typeof value !== 'object' || value === null) {
    return;
  }
  if (ancestors.has(value)) {
    fail(path, 'cyclic values are not allowed');
  }
  ancestors.add(value);
  if (Array.isArray(value)) {
    value.forEach((entry, index) =>
      assertAcyclic(entry, `${path}[${index}]`, ancestors)
    );
  } else {
    for (const [key, entry] of Object.entries(value)) {
      assertAcyclic(entry, `${path}.${key}`, ancestors);
    }
  }
  ancestors.delete(value);
};

const expectRecord = (
  value: unknown,
  path: string,
  requiredKeys: readonly string[],
  optionalKeys: readonly string[] = []
): UnknownRecord => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return fail(path, 'must be an object');
  }
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    return fail(path, 'must be a plain object');
  }
  const record = value as UnknownRecord;
  const allowed = new Set([...requiredKeys, ...optionalKeys]);
  for (const key of Object.keys(record)) {
    if (!allowed.has(key)) {
      fail(`${path}.${key}`, 'unknown field');
    }
  }
  for (const key of requiredKeys) {
    if (!Object.hasOwn(record, key)) {
      fail(`${path}.${key}`, 'is required');
    }
  }
  return record;
};

const expectString = (
  value: unknown,
  path: string,
  maximumLength = MAX_VALUE_LENGTH,
  allowWhitespaceEdges = false
): string => {
  if (typeof value !== 'string') {
    return fail(path, 'must be a string');
  }
  if (value.length === 0) {
    return fail(path, 'must not be empty');
  }
  if (value.length > maximumLength) {
    return fail(path, `must not exceed ${maximumLength} UTF-16 code units`);
  }
  if (FORBIDDEN_CONTROL_CHARACTERS.test(value)) {
    return fail(path, 'contains a forbidden control character');
  }
  if (!allowWhitespaceEdges && value.trim() !== value) {
    return fail(path, 'must not have leading or trailing whitespace');
  }
  return value;
};

const expectEnum = <T extends string>(
  value: unknown,
  path: string,
  values: ReadonlySet<T>
): T => {
  if (typeof value !== 'string' || !values.has(value as T)) {
    return fail(path, 'has an invalid enum value');
  }
  return value as T;
};

const expectConfidence = (value: unknown, path: string): number => {
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > 1
  ) {
    return fail(path, 'must be a finite number between 0 and 1');
  }
  return value;
};

const expectId = (value: unknown, path: string): string => {
  const id = expectString(value, path, 128);
  if (!ID_PATTERN.test(id)) {
    return fail(path, 'must be a lowercase kebab-case identifier');
  }
  return id;
};

const expectTimestamp = (value: unknown, path: string): string => {
  const timestamp = expectString(value, path, 64);
  const match = timestamp.match(
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?(?:Z|[+-]\d{2}:\d{2})$/u
  );
  if (match === null || !Number.isFinite(Date.parse(timestamp))) {
    return fail(path, 'must be a valid ISO 8601 timestamp with a timezone');
  }
  const [, year, month, day, hour, minute, second, fraction = '0'] = match;
  const calendarDate = new Date(0);
  calendarDate.setUTCFullYear(
    Number(year),
    Number(month) - 1,
    Number(day)
  );
  calendarDate.setUTCHours(
    Number(hour),
    Number(minute),
    Number(second),
    Number(fraction.padEnd(3, '0'))
  );
  if (
    calendarDate.getUTCFullYear() !== Number(year) ||
    calendarDate.getUTCMonth() !== Number(month) - 1 ||
    calendarDate.getUTCDate() !== Number(day) ||
    calendarDate.getUTCHours() !== Number(hour) ||
    calendarDate.getUTCMinutes() !== Number(minute) ||
    calendarDate.getUTCSeconds() !== Number(second)
  ) {
    return fail(path, 'must be a valid calendar timestamp');
  }
  return timestamp;
};

export const validateRequirementsInput = (input: unknown): string => {
  if (typeof input !== 'string') {
    return fail('$', 'requirements input must be a string');
  }
  if (input.trim().length === 0) {
    fail('$', 'requirements input must not be empty');
  }
  if (new TextEncoder().encode(input).byteLength > MAX_INPUT_BYTES) {
    fail('$', `requirements input must not exceed ${MAX_INPUT_BYTES} bytes`);
  }
  if (FORBIDDEN_CONTROL_CHARACTERS.test(input)) {
    fail('$', 'requirements input contains a forbidden control character');
  }
  return input;
};

const validateEvidence = (
  value: unknown,
  path: string,
  originalInput: string
): EvidenceReference => {
  const record = expectRecord(value, path, [
    'source',
    'startOffset',
    'endOffset',
    'quote',
  ]);
  if (record.source !== 'USER_INPUT') {
    fail(`${path}.source`, 'must be USER_INPUT');
  }
  if (
    !Number.isInteger(record.startOffset) ||
    (record.startOffset as number) < 0
  ) {
    fail(`${path}.startOffset`, 'must be a non-negative integer');
  }
  if (
    !Number.isInteger(record.endOffset) ||
    (record.endOffset as number) <= (record.startOffset as number) ||
    (record.endOffset as number) > originalInput.length
  ) {
    fail(`${path}.endOffset`, 'must be an integer within the source range');
  }
  const quote = expectString(record.quote, `${path}.quote`, MAX_VALUE_LENGTH, true);
  if (
    originalInput.slice(
      record.startOffset as number,
      record.endOffset as number
    ) !== quote
  ) {
    fail(path, 'quote does not match its source offsets');
  }
  return record as unknown as EvidenceReference;
};

const validateProvenance = (
  value: unknown,
  path: string,
  originalInput: string
): ItemProvenance => {
  const record = expectRecord(value, path, [
    'kind',
    'confirmation',
    'evidence',
  ], ['provider', 'model']);
  const kind = expectEnum(record.kind, `${path}.kind`, PROVENANCE_KINDS);
  const confirmation = expectEnum(
    record.confirmation,
    `${path}.confirmation`,
    CONFIRMATION_STATES
  );
  const evidenceValue = record.evidence;
  if (!Array.isArray(evidenceValue)) {
    return fail(`${path}.evidence`, 'must be an array');
  }
  if (evidenceValue.length > MAX_EVIDENCE_PER_ITEM) {
    fail(
      `${path}.evidence`,
      `must contain at most ${MAX_EVIDENCE_PER_ITEM} entries`
    );
  }
  const evidence = evidenceValue.map((entry, index) =>
    validateEvidence(entry, `${path}.evidence[${index}]`, originalInput)
  );
  const evidenceKeys = new Set(
    evidence.map((entry) => `${entry.startOffset}:${entry.endOffset}`)
  );
  if (evidenceKeys.size !== evidence.length) {
    fail(`${path}.evidence`, 'must not contain duplicate references');
  }
  if (kind === 'USER_EXPLICIT' && evidence.length === 0) {
    fail(`${path}.evidence`, 'USER_EXPLICIT items require source evidence');
  }
  if (kind === 'AI_SUGGESTION' && confirmation !== 'UNCONFIRMED') {
    fail(path, 'AI suggestions must remain UNCONFIRMED');
  }
  const hasProvider = Object.hasOwn(record, 'provider');
  const hasModel = Object.hasOwn(record, 'model');
  if (kind === 'AI_SUGGESTION') {
    const provider = expectString(record.provider, `${path}.provider`, 128);
    if (!PROVIDER_PATTERN.test(provider)) {
      fail(`${path}.provider`, 'must be a safe provider identifier');
    }
    if (hasModel) expectString(record.model, `${path}.model`, 256);
  } else if (hasProvider || hasModel) {
    fail(path, 'provider metadata is only allowed for AI suggestions');
  }
  return record as unknown as ItemProvenance;
};

const validateBaseItem = (
  value: unknown,
  path: string,
  originalInput: string,
  extraKeys: readonly string[] = []
): AnalysisItem & UnknownRecord => {
  const record = expectRecord(value, path, [
    'id',
    'value',
    'confidence',
    'provenance',
    ...extraKeys,
  ]);
  expectId(record.id, `${path}.id`);
  expectString(record.value, `${path}.value`);
  expectConfidence(record.confidence, `${path}.confidence`);
  validateProvenance(record.provenance, `${path}.provenance`, originalInput);
  return record as unknown as AnalysisItem & UnknownRecord;
};

const validateReferences = (
  value: unknown,
  path: string
): string[] => {
  if (!Array.isArray(value)) {
    return fail(path, 'must be an array');
  }
  if (value.length > MAX_REFERENCES_PER_ITEM) {
    fail(path, `must contain at most ${MAX_REFERENCES_PER_ITEM} references`);
  }
  const references = value.map((entry, index) =>
    expectId(entry, `${path}[${index}]`)
  );
  if (new Set(references).size !== references.length) {
    fail(path, 'must not contain duplicate references');
  }
  return references;
};

const validateRequirementItem = (
  value: unknown,
  path: string,
  originalInput: string
): RequirementItem => {
  const item = validateBaseItem(value, path, originalInput, [
    'modality',
    'actorRefs',
    'entityRefs',
  ]);
  expectEnum(item.modality, `${path}.modality`, MODALITIES);
  validateReferences(item.actorRefs, `${path}.actorRefs`);
  validateReferences(item.entityRefs, `${path}.entityRefs`);
  return item as unknown as RequirementItem;
};

const validateQuestion = (
  value: unknown,
  path: string,
  originalInput: string
): ClarificationQuestion => {
  const item = validateBaseItem(value, path, originalInput, [
    'required',
    'section',
  ]);
  if (typeof item.required !== 'boolean') {
    fail(`${path}.required`, 'must be a boolean');
  }
  expectEnum(item.section, `${path}.section`, REQUIREMENTS_SECTIONS);
  return item as unknown as ClarificationQuestion;
};

const validateArray = <T>(
  value: unknown,
  path: string,
  validator: (entry: unknown, entryPath: string) => T
): T[] => {
  if (!Array.isArray(value)) {
    return fail(path, 'must be an array');
  }
  if (value.length > MAX_ITEMS_PER_SECTION) {
    fail(path, `must contain at most ${MAX_ITEMS_PER_SECTION} items`);
  }
  return value.map((entry, index) => validator(entry, `${path}[${index}]`));
};

const validateMatchedIndicator = (value: unknown, path: string): void => {
  const record = expectRecord(value, path, ['term', 'category', 'weight']);
  expectString(record.term, `${path}.term`, 256);
  expectEnum(
    record.category,
    `${path}.category`,
    new Set(['supported', 'unsupported'])
  );
  if (typeof record.weight !== 'number' || !Number.isFinite(record.weight)) {
    fail(`${path}.weight`, 'must be a finite number');
  }
};

const validateScopeEvaluation = (
  value: unknown,
  path: string,
  originalInput: string
): void => {
  const record = expectRecord(value, path, [
    'request',
    'classification',
    'confidence',
    'score',
    'matchedIndicators',
    'reason',
  ]);
  const request = expectString(
    record.request,
    `${path}.request`,
    MAX_INPUT_BYTES,
    true
  );
  if (request !== originalInput.trim()) {
    fail(`${path}.request`, 'must equal the trimmed original input');
  }
  expectEnum(
    record.classification,
    `${path}.classification`,
    new Set(['SUPPORTED', 'UNSUPPORTED', 'NEEDS_CLARIFICATION'])
  );
  expectEnum(
    record.confidence,
    `${path}.confidence`,
    new Set(['high', 'medium', 'low'])
  );
  if (typeof record.score !== 'number' || !Number.isFinite(record.score)) {
    fail(`${path}.score`, 'must be a finite number');
  }
  validateArray(
    record.matchedIndicators,
    `${path}.matchedIndicators`,
    validateMatchedIndicator
  );
  expectString(record.reason, `${path}.reason`, MAX_VALUE_LENGTH);
};

const countProvenance = (items: AnalysisItem[]) => {
  const byKind: Record<ProvenanceKind, number> = {
    USER_EXPLICIT: 0,
    DETERMINISTIC_INFERENCE: 0,
    AI_SUGGESTION: 0,
  };
  const byConfirmation: Record<ConfirmationState, number> = {
    CONFIRMED: 0,
    UNCONFIRMED: 0,
  };
  for (const item of items) {
    byKind[item.provenance.kind] += 1;
    byConfirmation[item.provenance.confirmation] += 1;
  }
  return { byKind, byConfirmation };
};

const validateProvenanceSummary = (
  value: unknown,
  path: string,
  items: AnalysisItem[]
): void => {
  const record = expectRecord(value, path, ['byKind', 'byConfirmation']);
  const byKind = expectRecord(record.byKind, `${path}.byKind`, [
    'USER_EXPLICIT',
    'DETERMINISTIC_INFERENCE',
    'AI_SUGGESTION',
  ]);
  const byConfirmation = expectRecord(
    record.byConfirmation,
    `${path}.byConfirmation`,
    ['CONFIRMED', 'UNCONFIRMED']
  );
  const expected = countProvenance(items);
  for (const kind of PROVENANCE_KINDS) {
    if (byKind[kind] !== expected.byKind[kind]) {
      fail(`${path}.byKind.${kind}`, 'does not match aggregate items');
    }
  }
  for (const state of CONFIRMATION_STATES) {
    if (byConfirmation[state] !== expected.byConfirmation[state]) {
      fail(`${path}.byConfirmation.${state}`, 'does not match aggregate items');
    }
  }
};

export const validateRequirementsAnalysis = (
  input: unknown
): RequirementsAnalysis => {
  assertAcyclic(input);
  const record = expectRecord(input, '$', [
    'schemaVersion',
    'id',
    'originalInput',
    'projectGoal',
    'problemStatement',
    'stakeholders',
    'actors',
    'functionalRequirements',
    'nonFunctionalRequirements',
    'businessRules',
    'constraints',
    'assumptions',
    'entities',
    'boundedContexts',
    'domainEvents',
    'risks',
    'ambiguities',
    'clarificationQuestions',
    'scopeEvaluation',
    'status',
    'confidence',
    'mode',
    'provenanceSummary',
    'createdAt',
    'updatedAt',
  ]);
  if (record.schemaVersion !== 1) {
    fail('$.schemaVersion', 'must be the supported version 1');
  }
  const aggregateId = expectId(record.id, '$.id');
  const originalInput = validateRequirementsInput(record.originalInput);
  const allItems: AnalysisItem[] = [];
  const validateItemAt = (entry: unknown, path: string): AnalysisItem => {
    const item = validateBaseItem(entry, path, originalInput);
    allItems.push(item);
    return item;
  };
  const validateRequirementAt = (
    entry: unknown,
    path: string
  ): RequirementItem => {
    const item = validateRequirementItem(entry, path, originalInput);
    allItems.push(item);
    return item;
  };
  const validateQuestionAt = (
    entry: unknown,
    path: string
  ): ClarificationQuestion => {
    const item = validateQuestion(entry, path, originalInput);
    allItems.push(item);
    return item;
  };

  const projectGoal =
    record.projectGoal === null
      ? null
      : validateItemAt(record.projectGoal, '$.projectGoal');
  const problemStatement =
    record.problemStatement === null
      ? null
      : validateItemAt(record.problemStatement, '$.problemStatement');
  const stakeholders = validateArray(
    record.stakeholders,
    '$.stakeholders',
    validateItemAt
  );
  const actors = validateArray(record.actors, '$.actors', validateItemAt);
  const functionalRequirements = validateArray(
    record.functionalRequirements,
    '$.functionalRequirements',
    validateRequirementAt
  );
  const nonFunctionalRequirements = validateArray(
    record.nonFunctionalRequirements,
    '$.nonFunctionalRequirements',
    validateRequirementAt
  );
  for (const section of [
    'businessRules',
    'assumptions',
    'boundedContexts',
    'domainEvents',
    'risks',
  ] as const) {
    validateArray(record[section], `$.${section}`, validateItemAt);
  }
  const constraints = validateArray(
    record.constraints,
    '$.constraints',
    validateItemAt
  );
  const ambiguities = validateArray(
    record.ambiguities,
    '$.ambiguities',
    validateItemAt
  );
  const entities = validateArray(record.entities, '$.entities', validateItemAt);
  const clarificationQuestions = validateArray(
    record.clarificationQuestions,
    '$.clarificationQuestions',
    validateQuestionAt
  );
  if (allItems.length > MAX_TOTAL_ITEMS) {
    fail('$', `must contain at most ${MAX_TOTAL_ITEMS} total items`);
  }

  const ids = new Set<string>();
  for (const item of allItems) {
    if (ids.has(item.id)) {
      fail('$', `contains duplicate item id '${item.id}'`);
    }
    ids.add(item.id);
  }
  const actorIds = new Set(actors.map((item) => item.id));
  const entityIds = new Set(entities.map((item) => item.id));
  for (const [section, requirements] of [
    ['functionalRequirements', functionalRequirements],
    ['nonFunctionalRequirements', nonFunctionalRequirements],
  ] as const) {
    requirements.forEach((requirement, index) => {
      requirement.actorRefs.forEach((reference, referenceIndex) => {
        if (!actorIds.has(reference)) {
          fail(
            `$.${section}[${index}].actorRefs[${referenceIndex}]`,
            'does not reference an actor in this aggregate'
          );
        }
      });
      requirement.entityRefs.forEach((reference, referenceIndex) => {
        if (!entityIds.has(reference)) {
          fail(
            `$.${section}[${index}].entityRefs[${referenceIndex}]`,
            'does not reference an entity in this aggregate'
          );
        }
      });
    });
  }

  validateScopeEvaluation(record.scopeEvaluation, '$.scopeEvaluation', originalInput);
  const status = expectEnum(
    record.status,
    '$.status',
    ANALYSIS_STATUSES
  );
  const scopeClassification = (record.scopeEvaluation as UnknownRecord)
    .classification;
  const confirmed = (items: readonly AnalysisItem[]): boolean =>
    items.some(
      (item) =>
        item.provenance.confirmation === 'CONFIRMED' &&
        item.provenance.kind !== 'AI_SUGGESTION'
    );
  const confirmedItem = (item: AnalysisItem | null): boolean =>
    item !== null && confirmed([item]);
  const actionableQuestions = clarificationQuestions.filter(
    (question) => question.provenance.kind !== 'AI_SUGGESTION'
  );
  const hasRequiredGap =
    !confirmedItem(projectGoal) ||
    (!confirmed(stakeholders) && !confirmed(actors)) ||
    !confirmed(functionalRequirements) ||
    confirmed(ambiguities);
  const hasOptionalGap =
    !confirmedItem(problemStatement) ||
    !confirmed(nonFunctionalRequirements) ||
    !confirmed(constraints);
  const expectedStatus =
    scopeClassification === 'UNSUPPORTED'
      ? 'OUT_OF_SCOPE'
      : scopeClassification === 'NEEDS_CLARIFICATION' ||
          hasRequiredGap ||
          actionableQuestions.some((question) => question.required)
        ? 'NEEDS_CLARIFICATION'
        : hasOptionalGap || actionableQuestions.length > 0
          ? 'PARTIAL'
          : 'COMPLETE';
  if (status !== expectedStatus) {
    fail('$.status', `must be ${expectedStatus} for the aggregate contents`);
  }
  expectConfidence(record.confidence, '$.confidence');
  expectEnum(record.mode, '$.mode', ANALYSIS_MODES);
  validateProvenanceSummary(record.provenanceSummary, '$.provenanceSummary', allItems);
  const createdAt = expectTimestamp(record.createdAt, '$.createdAt');
  const updatedAt = expectTimestamp(record.updatedAt, '$.updatedAt');
  if (Date.parse(createdAt) > Date.parse(updatedAt)) {
    fail('$.updatedAt', 'must not precede createdAt');
  }
  if (aggregateId !== createRequirementsAnalysisId(record)) {
    fail('$.id', 'does not match the aggregate contents');
  }

  return structuredClone(record) as unknown as RequirementsAnalysis;
};

const validateSessionInput = (value: unknown, path: string): string => {
  const input = expectString(value, path, MAX_INPUT_BYTES, true);
  if (input.trim().length === 0) {
    fail(path, 'must not be blank');
  }
  if (new TextEncoder().encode(input).byteLength > MAX_INPUT_BYTES) {
    fail(path, `must not exceed ${MAX_INPUT_BYTES} bytes`);
  }
  return input;
};

const validateSessionTurn = (
  value: unknown,
  path: string
): RequirementsSessionTurn => {
  const record = expectRecord(
    value,
    path,
    ['id', 'kind', 'input', 'analysis', 'createdAt'],
    ['questionId']
  );
  expectId(record.id, `${path}.id`);
  const kind = expectEnum(record.kind, `${path}.kind`, SESSION_TURN_KINDS);
  validateSessionInput(record.input, `${path}.input`);
  const hasQuestionId = Object.hasOwn(record, 'questionId');
  if (kind === 'ANSWER' && !hasQuestionId) {
    fail(`${path}.questionId`, 'is required for ANSWER turns');
  }
  if (kind === 'DESCRIPTION' && hasQuestionId) {
    fail(`${path}.questionId`, 'is not allowed for DESCRIPTION turns');
  }
  if (hasQuestionId) {
    expectId(record.questionId, `${path}.questionId`);
  }
  validateRequirementsAnalysis(record.analysis);
  expectTimestamp(record.createdAt, `${path}.createdAt`);
  return record as unknown as RequirementsSessionTurn;
};

export const validateRequirementsSession = (
  data: unknown
): RequirementsSession => {
  assertAcyclic(data);
  const record = expectRecord(
    data,
    '$',
    [
      'schemaVersion',
      'id',
      'mode',
      'status',
      'turns',
      'currentAnalysis',
      'pendingQuestionIds',
      'createdAt',
      'updatedAt',
    ],
    ['savedAnalysisId']
  );
  if (record.schemaVersion !== 1) {
    fail('$.schemaVersion', 'must be the supported version 1');
  }
  expectId(record.id, '$.id');
  expectEnum(record.mode, '$.mode', SESSION_MODES);
  expectEnum(record.status, '$.status', SESSION_STATUSES);
  const turnsValue = record.turns;
  if (!Array.isArray(turnsValue)) {
    return fail('$.turns', 'must be an array');
  }
  if (turnsValue.length > MAX_SESSION_TURNS) {
    fail('$.turns', `must contain at most ${MAX_SESSION_TURNS} turns`);
  }
  const turns = turnsValue.map((turn, index) =>
    validateSessionTurn(turn, `$.turns[${index}]`)
  );
  const turnIds = turns.map((turn) => turn.id);
  if (new Set(turnIds).size !== turnIds.length) {
    fail('$.turns', 'must not contain duplicate turn IDs');
  }
  const currentAnalysis =
    record.currentAnalysis === null
      ? null
      : validateRequirementsAnalysis(record.currentAnalysis);
  const latestTurn = turns.at(-1);
  if (
    latestTurn !== undefined &&
    (currentAnalysis === null ||
      !isDeepStrictEqual(currentAnalysis, latestTurn.analysis))
  ) {
    fail('$.currentAnalysis', 'must equal the latest turn analysis');
  }
  const pendingQuestionIds = validateReferences(
    record.pendingQuestionIds,
    '$.pendingQuestionIds'
  );
  const currentQuestionIds = new Set(
    currentAnalysis?.clarificationQuestions.map((question) => question.id) ?? []
  );
  pendingQuestionIds.forEach((questionId, index) => {
    if (!currentQuestionIds.has(questionId)) {
      fail(
        `$.pendingQuestionIds[${index}]`,
        'does not reference a current clarification question'
      );
    }
  });
  if (Object.hasOwn(record, 'savedAnalysisId')) {
    expectId(record.savedAnalysisId, '$.savedAnalysisId');
  }
  const createdAt = expectTimestamp(record.createdAt, '$.createdAt');
  const updatedAt = expectTimestamp(record.updatedAt, '$.updatedAt');
  if (Date.parse(createdAt) > Date.parse(updatedAt)) {
    fail('$.updatedAt', 'must not precede createdAt');
  }
  turns.forEach((turn, index) => {
    const turnTime = Date.parse(turn.createdAt);
    if (turnTime < Date.parse(createdAt) || turnTime > Date.parse(updatedAt)) {
      fail(
        `$.turns[${index}].createdAt`,
        'must fall within the session timestamps'
      );
    }
    if (
      index > 0 &&
      turnTime < Date.parse(turns[index - 1]?.createdAt ?? createdAt)
    ) {
      fail(`$.turns[${index}].createdAt`, 'must be chronological');
    }
  });

  return structuredClone(record) as unknown as RequirementsSession;
};
