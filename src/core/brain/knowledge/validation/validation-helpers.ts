import { KnowledgeValidationIssue } from '../domain/index.js';

export const addIssue = (
  issues: KnowledgeValidationIssue[],
  code: string,
  path: string,
  message: string
): void => {
  issues.push({ code, path, message });
};

export const isNonEmptyString = (value: unknown): value is string => {
  return typeof value === 'string' && value.trim().length > 0;
};

export const isObjectRecord = (
  value: unknown
): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

export const validateKnownKeys = (
  value: Record<string, unknown>,
  allowedKeys: readonly string[],
  path: string,
  issues: KnowledgeValidationIssue[]
): void => {
  const allowed = new Set(allowedKeys);
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) {
      addIssue(
        issues,
        'UNKNOWN_FIELD',
        `${path}.${key}`,
        `Unknown field '${key}' is not allowed.`
      );
    }
  }
};

export const isStringArray = (value: unknown): value is string[] => {
  return Array.isArray(value) && value.every(isNonEmptyString);
};

export const isIsoDate = (value: unknown): value is string => {
  if (typeof value !== 'string') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
};

export const isPublicationDate = (value: unknown): value is string => {
  if (typeof value !== 'string') return false;
  if (/^\d{4}$/.test(value)) return true;
  const yearMonth = /^(\d{4})-(\d{2})$/.exec(value);
  if (yearMonth) {
    const month = Number(yearMonth[2]);
    return month >= 1 && month <= 12;
  }
  return isIsoDate(value);
};
