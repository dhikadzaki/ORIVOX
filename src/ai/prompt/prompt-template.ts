import {
  PROMPT_SECTION_PRIORITIES,
  PromptError,
  type JsonObject,
  type JsonValue,
  type PromptSection,
  type PromptSectionPriority,
  type PromptTemplate,
} from './prompt.types.js';

export const DEFAULT_PROMPT_TEMPLATE_ID = 'requirements-enrichment';
export const DEFAULT_PROMPT_TEMPLATE_VERSION = '1.0.0';

export const DEFAULT_REQUIRED_PROMPT_SECTIONS = Object.freeze([
  'Original User Input',
  'Goal',
  'Functional Requirements',
  'Actors',
] as const);

const TEMPLATE_VERSION_PATTERN = /^\d+\.\d+\.\d+$/u;

const normalizeName = (name: string): string =>
  name.trim().toLocaleLowerCase('en-US');

const isPlainJsonObject = (value: unknown): value is JsonObject =>
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value) &&
  Object.getPrototypeOf(value) === Object.prototype;

const isNonNegativeInteger = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0;

const isPromptSectionPriority = (
  value: unknown
): value is PromptSectionPriority =>
  PROMPT_SECTION_PRIORITIES.includes(value as PromptSectionPriority);

const failTemplate = (message: string, path: string, value: unknown): never => {
  throw new PromptError({
    code: 'INVALID_TEMPLATE',
    message,
    path,
    value,
  });
};

export const isValidPromptTemplateVersion = (version: string): boolean =>
  TEMPLATE_VERSION_PATTERN.test(version);

export const deepFreeze = <T>(value: T): T => {
  if (
    value === null ||
    (typeof value !== 'object' && typeof value !== 'function')
  ) {
    return value;
  }

  const record = value as Record<PropertyKey, unknown>;
  for (const key of Reflect.ownKeys(record)) {
    deepFreeze(record[key]);
  }
  return Object.freeze(value) as T;
};

const cloneJsonValue = (value: JsonValue): JsonValue => {
  if (Array.isArray(value)) return value.map(cloneJsonValue);
  if (value !== null && typeof value === 'object') {
    const clone: Record<string, JsonValue> = {};
    const objectValue = value as JsonObject;
    for (const key of Object.keys(objectValue)) {
      clone[key] = cloneJsonValue(objectValue[key] ?? null);
    }
    return clone;
  }
  return value;
};

export const cloneJsonObject = (value: JsonObject): JsonObject =>
  cloneJsonValue(value) as JsonObject;

const sortJsonValue = (value: JsonValue): JsonValue => {
  if (Array.isArray(value)) return value.map(sortJsonValue);
  if (value !== null && typeof value === 'object') {
    const sorted: Record<string, JsonValue> = {};
    const objectValue = value as JsonObject;
    for (const key of Object.keys(objectValue).sort()) {
      sorted[key] = sortJsonValue(objectValue[key] ?? null);
    }
    return sorted;
  }
  return value;
};

export const stableStringifyJson = (value: JsonValue): string =>
  JSON.stringify(sortJsonValue(value), null, 2);

const clonePromptSection = (section: PromptSection): PromptSection => ({
  name: section.name,
  priority: section.priority,
  required: section.required,
  content: section.content,
  ...(section.maxTokens === undefined ? {} : { maxTokens: section.maxTokens }),
});

export const clonePromptTemplate = (template: PromptTemplate): PromptTemplate =>
  deepFreeze({
    id: template.id,
    version: template.version,
    description: template.description,
    systemPrompt: template.systemPrompt,
    sections: template.sections.map(clonePromptSection),
    outputSchema: cloneJsonObject(template.outputSchema),
    metadata: cloneJsonObject(template.metadata),
    ...(template.maxTokens === undefined ? {} : { maxTokens: template.maxTokens }),
  });

export const validatePromptTemplate = (
  template: PromptTemplate
): PromptTemplate => {
  if (typeof template.id !== 'string' || template.id.trim().length === 0) {
    failTemplate('template id must be a non-empty string', '$.id', template.id);
  }
  if (!isValidPromptTemplateVersion(template.version)) {
    failTemplate(
      'template version must use MAJOR.MINOR.PATCH',
      '$.version',
      template.version
    );
  }
  if (
    typeof template.description !== 'string' ||
    template.description.trim().length === 0
  ) {
    failTemplate(
      'description must be a non-empty string',
      '$.description',
      template.description
    );
  }
  if (
    typeof template.systemPrompt !== 'string' ||
    template.systemPrompt.trim().length === 0
  ) {
    failTemplate(
      'system prompt must be a non-empty string',
      '$.systemPrompt',
      template.systemPrompt
    );
  }
  if (!Array.isArray(template.sections) || template.sections.length === 0) {
    failTemplate('sections must be a non-empty array', '$.sections', template.sections);
  }
  if (!isPlainJsonObject(template.outputSchema)) {
    failTemplate('output schema must be an object', '$.outputSchema', template.outputSchema);
  }
  if (!isPlainJsonObject(template.metadata)) {
    failTemplate('metadata must be an object', '$.metadata', template.metadata);
  }
  if (
    template.maxTokens !== undefined &&
    !isNonNegativeInteger(template.maxTokens)
  ) {
    failTemplate('maxTokens must be a non-negative integer', '$.maxTokens', template.maxTokens);
  }

  const seenSections = new Set<string>();
  for (const [index, section] of template.sections.entries()) {
    const path = `$.sections[${index}]`;
    if (typeof section.name !== 'string' || section.name.trim().length === 0) {
      failTemplate('section name must be a non-empty string', `${path}.name`, section.name);
    }
    const key = normalizeName(section.name);
    if (seenSections.has(key)) {
      failTemplate('duplicate section name', `${path}.name`, section.name);
    }
    seenSections.add(key);

    if (!isPromptSectionPriority(section.priority)) {
      failTemplate('invalid section priority', `${path}.priority`, section.priority);
    }
    if (typeof section.required !== 'boolean') {
      failTemplate('section required flag must be boolean', `${path}.required`, section.required);
    }
    if (typeof section.content !== 'string') {
      failTemplate('section content must be a string', `${path}.content`, section.content);
    }
    if (section.maxTokens !== undefined && !isNonNegativeInteger(section.maxTokens)) {
      failTemplate('section maxTokens must be a non-negative integer', `${path}.maxTokens`, section.maxTokens);
    }
  }

  for (const requiredName of DEFAULT_REQUIRED_PROMPT_SECTIONS) {
    const section = template.sections.find(
      (candidate) => normalizeName(candidate.name) === normalizeName(requiredName)
    );
    if (section === undefined || !section.required) {
      failTemplate(
        `missing required section '${requiredName}'`,
        '$.sections',
        template.sections.map((candidate) => candidate.name)
      );
    }
  }

  return template;
};

export const createPromptTemplate = (template: PromptTemplate): PromptTemplate =>
  clonePromptTemplate(validatePromptTemplate(template));

const requirementsEnrichmentOutputSchema: JsonObject = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  type: 'object',
  additionalProperties: false,
  required: ['templateId', 'templateVersion', 'executiveSummary', 'suggestions'],
  properties: {
    templateId: { const: DEFAULT_PROMPT_TEMPLATE_ID },
    templateVersion: { const: DEFAULT_PROMPT_TEMPLATE_VERSION },
    executiveSummary: { type: 'string', minLength: 1, maxLength: 2000 },
    suggestions: {
      type: 'object',
      additionalProperties: false,
      required: [
        'risks',
        'missingRequirements',
        'architectureSuggestions',
        'technologySuggestions',
        'improvementRecommendations',
        'clarificationRecommendations',
      ],
      properties: {
        risks: {
          type: 'array',
          maxItems: 10,
          items: {
            type: 'object',
            additionalProperties: false,
            required: ['description', 'evidence'],
            properties: {
              description: { type: 'string', minLength: 1, maxLength: 1000 },
              evidence: { type: 'array', items: { type: 'string' }, maxItems: 5 },
            },
          },
        },
        missingRequirements: {
          type: 'array',
          maxItems: 10,
          items: {
            type: 'object',
            additionalProperties: false,
            required: ['requirement', 'reason'],
            properties: {
              requirement: { type: 'string', minLength: 1, maxLength: 1000 },
              reason: { type: 'string', minLength: 1, maxLength: 1000 },
            },
          },
        },
        architectureSuggestions: {
          type: 'array',
          maxItems: 10,
          items: {
            type: 'object',
            additionalProperties: false,
            required: ['suggestion', 'rationale'],
            properties: {
              suggestion: { type: 'string', minLength: 1, maxLength: 1000 },
              rationale: { type: 'string', minLength: 1, maxLength: 1000 },
            },
          },
        },
        technologySuggestions: {
          type: 'array',
          maxItems: 10,
          items: {
            type: 'object',
            additionalProperties: false,
            required: ['technology', 'reason'],
            properties: {
              technology: { type: 'string', minLength: 1, maxLength: 200 },
              reason: { type: 'string', minLength: 1, maxLength: 1000 },
            },
          },
        },
        improvementRecommendations: {
          type: 'array',
          maxItems: 10,
          items: {
            type: 'object',
            additionalProperties: false,
            required: ['recommendation', 'benefit'],
            properties: {
              recommendation: { type: 'string', minLength: 1, maxLength: 1000 },
              benefit: { type: 'string', minLength: 1, maxLength: 1000 },
            },
          },
        },
        clarificationRecommendations: {
          type: 'array',
          maxItems: 10,
          items: {
            type: 'object',
            additionalProperties: false,
            required: ['question', 'reason'],
            properties: {
              question: { type: 'string', minLength: 1, maxLength: 1000 },
              reason: { type: 'string', minLength: 1, maxLength: 1000 },
            },
          },
        },
      },
    },
  },
};

export const REQUIREMENTS_ENRICHMENT_TEMPLATE = createPromptTemplate({
  id: DEFAULT_PROMPT_TEMPLATE_ID,
  version: DEFAULT_PROMPT_TEMPLATE_VERSION,
  description: 'Default prompt for additive requirements enrichment suggestions.',
  systemPrompt: [
    'You are ORIVOX AI Architect, a software architecture assistant.',
    'Use the deterministic requirements analysis as the source of truth.',
    'Do not overwrite, remove, or contradict deterministic facts.',
    'Do not invent provider metadata, IDs, confidence scores, or persistence behavior.',
    'Return only one valid JSON object matching the embedded schema.',
    'If evidence is weak, keep suggestions conservative and explain the reason.',
  ].join('\n'),
  sections: [
    {
      name: 'Original User Input',
      priority: 0,
      required: true,
      content: '{{originalInput}}',
      maxTokens: 2400,
    },
    {
      name: 'Goal',
      priority: 0,
      required: true,
      content: '{{goal}}',
      maxTokens: 700,
    },
    {
      name: 'Functional Requirements',
      priority: 0,
      required: true,
      content: '{{functionalRequirements}}',
      maxTokens: 2400,
    },
    {
      name: 'Actors',
      priority: 0,
      required: true,
      content: '{{actors}}',
      maxTokens: 900,
    },
    {
      name: 'Business Rules',
      priority: 1,
      required: false,
      content: '{{businessRules}}',
      maxTokens: 1000,
    },
    {
      name: 'Constraints',
      priority: 1,
      required: false,
      content: '{{constraints}}',
      maxTokens: 1200,
    },
    {
      name: 'Clarification Questions',
      priority: 1,
      required: false,
      content: '{{clarificationQuestions}}',
      maxTokens: 1000,
    },
    {
      name: 'Validation Issues',
      priority: 1,
      required: false,
      content: '{{validationIssues}}',
      maxTokens: 900,
    },
    {
      name: 'Metadata',
      priority: 2,
      required: false,
      content: '{{metadata}}',
      maxTokens: 600,
    },
    {
      name: 'Entities',
      priority: 2,
      required: false,
      content: '{{entities}}',
      maxTokens: 900,
    },
    {
      name: 'Examples',
      priority: 2,
      required: false,
      content: '{{examples}}',
      maxTokens: 500,
    },
    {
      name: 'Notes',
      priority: 2,
      required: false,
      content: '{{notes}}',
      maxTokens: 700,
    },
  ],
  outputSchema: requirementsEnrichmentOutputSchema,
  metadata: {
    phase: '4.3C',
    deterministic: true,
    providerIndependent: true,
    category: 'requirements-enrichment',
  },
});
