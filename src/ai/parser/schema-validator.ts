import { deepFreeze } from '../../core/deep-freeze.js';
import type {
  ParserConfig,
  ParserIssue,
  ParserJsonValue,
  ParserSchema,
  ParserSchemaType,
  SchemaValidationResult,
} from './parser.types.js';

const typeOfJsonValue = (value: ParserJsonValue): ParserSchemaType => {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  if (typeof value === 'number' && Number.isInteger(value)) return 'integer';
  if (typeof value === 'number') return 'number';
  if (typeof value === 'object') return 'object';
  if (typeof value === 'string') return 'string';
  if (typeof value === 'boolean') return 'boolean';
  return 'null';
};

const stableStringify = (value: ParserJsonValue): string => {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const objectValue = value as { readonly [key: string]: ParserJsonValue };
  return `{${Object.keys(objectValue)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${stableStringify(objectValue[key] ?? null)}`)
    .join(',')}}`;
};

const typeMatches = (value: ParserJsonValue, type: ParserSchemaType): boolean => {
  const actual = typeOfJsonValue(value);
  if (type === 'number') return actual === 'number' || actual === 'integer';
  return actual === type;
};

const schemaTypes = (schema: ParserSchema): readonly ParserSchemaType[] => {
  const type = schema.type;
  if (type === undefined) return [];
  return Array.isArray(type) ? type : [type as ParserSchemaType];
};

const issue = (
  code: ParserIssue['code'],
  message: string,
  path: string,
  value?: unknown
): ParserIssue => ({
  code,
  message,
  path,
  ...(value === undefined ? {} : { value }),
});

const validateString = (
  value: string,
  schema: ParserSchema,
  path: string,
  errors: ParserIssue[]
): void => {
  if (schema.minLength !== undefined && value.length < schema.minLength) {
    errors.push(issue('INVALID_SCHEMA', `string must be at least ${schema.minLength} characters`, path, value));
  }
  if (schema.maxLength !== undefined && value.length > schema.maxLength) {
    errors.push(issue('INVALID_SCHEMA', `string must be at most ${schema.maxLength} characters`, path, value));
  }
};

const validateNumber = (
  value: number,
  schema: ParserSchema,
  path: string,
  errors: ParserIssue[]
): void => {
  if (schema.minimum !== undefined && value < schema.minimum) {
    errors.push(issue('INVALID_SCHEMA', `number must be at least ${schema.minimum}`, path, value));
  }
  if (schema.maximum !== undefined && value > schema.maximum) {
    errors.push(issue('INVALID_SCHEMA', `number must be at most ${schema.maximum}`, path, value));
  }
};

const validateArray = (
  value: readonly ParserJsonValue[],
  schema: ParserSchema,
  config: ParserConfig,
  path: string,
  errors: ParserIssue[]
): void => {
  if (schema.minItems !== undefined && value.length < schema.minItems) {
    errors.push(issue('INVALID_SCHEMA', `array must contain at least ${schema.minItems} items`, path, value.length));
  }
  if (schema.maxItems !== undefined && value.length > schema.maxItems) {
    errors.push(issue('INVALID_SCHEMA', `array must contain at most ${schema.maxItems} items`, path, value.length));
  }
  if (schema.items !== undefined) {
    value.forEach((item, index) => {
      validateValue(item, schema.items as ParserSchema, config, `${path}[${index}]`, errors);
    });
  }
};

const validateObject = (
  value: { readonly [key: string]: ParserJsonValue },
  schema: ParserSchema,
  config: ParserConfig,
  path: string,
  errors: ParserIssue[]
): void => {
  const properties = schema.properties ?? {};
  const required = schema.required ?? [];

  for (const key of required) {
    if (!(key in value)) {
      errors.push(issue('MISSING_FIELD', `missing required field '${key}'`, `${path}.${key}`));
    }
  }

  for (const [key, item] of Object.entries(value)) {
    const childSchema = properties[key];
    if (childSchema !== undefined) {
      validateValue(item, childSchema, config, `${path}.${key}`, errors);
      continue;
    }

    if (typeof schema.additionalProperties === 'object') {
      validateValue(item, schema.additionalProperties, config, `${path}.${key}`, errors);
      continue;
    }

    if (schema.additionalProperties === false || config.strictMode) {
      errors.push(issue('UNKNOWN_FIELD', `unknown field '${key}'`, `${path}.${key}`, item));
    }
  }
};

const validateValue = (
  value: ParserJsonValue,
  schema: ParserSchema,
  config: ParserConfig,
  path: string,
  errors: ParserIssue[]
): void => {
  if (schema.const !== undefined && stableStringify(value) !== stableStringify(schema.const)) {
    errors.push(issue('INVALID_SCHEMA', 'value does not match required const', path, value));
  }

  if (
    schema.enum !== undefined &&
    !schema.enum.some((allowedValue) => stableStringify(value) === stableStringify(allowedValue))
  ) {
    errors.push(issue('INVALID_SCHEMA', 'value is not one of the allowed enum values', path, value));
  }

  const allowedTypes = schemaTypes(schema);
  if (allowedTypes.length > 0 && !allowedTypes.some((type) => typeMatches(value, type))) {
    errors.push(
      issue(
        'TYPE_MISMATCH',
        `expected ${allowedTypes.join(' or ')}, received ${typeOfJsonValue(value)}`,
        path,
        value
      )
    );
    return;
  }

  if (typeof value === 'string') validateString(value, schema, path, errors);
  if (typeof value === 'number') validateNumber(value, schema, path, errors);
  if (Array.isArray(value)) validateArray(value, schema, config, path, errors);
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    validateObject(value as { readonly [key: string]: ParserJsonValue }, schema, config, path, errors);
  }
};

const validateAllowedKeys = (
  value: ParserJsonValue,
  allowedKeys: readonly string[]
): readonly ParserIssue[] => {
  if (allowedKeys.length === 0 || value === null || Array.isArray(value) || typeof value !== 'object') {
    return [];
  }

  const allowed = new Set(allowedKeys);
  return Object.entries(value)
    .filter(([key]) => !allowed.has(key))
    .map(([key, item]) => issue('UNKNOWN_FIELD', `unknown field '${key}'`, `$.${key}`, item));
};

export const validateAgainstSchema = (
  value: ParserJsonValue,
  schema: ParserSchema | undefined,
  config: ParserConfig
): SchemaValidationResult => {
  const errors: ParserIssue[] = [];

  if (schema === undefined) {
    errors.push(...validateAllowedKeys(value, config.allowedKeys));
  } else {
    validateValue(value, schema, config, '$', errors);
  }

  return deepFreeze({
    valid: errors.length === 0,
    errors,
  });
};
