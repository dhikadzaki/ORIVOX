import {
  PromptError,
  type PromptTemplate,
  type PromptTemplateRegistry,
} from './prompt.types.js';
import {
  clonePromptTemplate,
  REQUIREMENTS_ENRICHMENT_TEMPLATE,
  validatePromptTemplate,
} from './prompt-template.js';

const normalizeTemplateId = (id: string): string =>
  id.trim().toLocaleLowerCase('en-US');

export const createPromptTemplateRegistry = (
  initialTemplates: readonly PromptTemplate[] = []
): PromptTemplateRegistry => {
  const templates = new Map<string, PromptTemplate>();

  const register = (template: PromptTemplate): void => {
    validatePromptTemplate(template);
    const key = normalizeTemplateId(template.id);
    if (templates.has(key)) {
      throw new PromptError({
        code: 'DUPLICATE_TEMPLATE_ID',
        message: `Prompt template '${template.id}' is already registered.`,
        path: '$.id',
        value: template.id,
      });
    }
    templates.set(key, clonePromptTemplate(template));
  };

  const get = (id: string): PromptTemplate | undefined =>
    templates.get(normalizeTemplateId(id));

  const list = (): readonly PromptTemplate[] =>
    Object.freeze(Array.from(templates.values()));

  for (const template of initialTemplates) register(template);

  return { register, get, list };
};

export const createDefaultPromptTemplateRegistry = (): PromptTemplateRegistry =>
  createPromptTemplateRegistry([REQUIREMENTS_ENRICHMENT_TEMPLATE]);
