import { deepFreeze } from '../../core/deep-freeze.js';
import type {
  AiContextReport,
  AiContextSection,
  AiContextTrimmedSection,
  AiContextValidationSummary,
} from './context.types.js';

export const createAiContextReport = (
  sections: readonly AiContextSection[],
  removedSections: readonly AiContextTrimmedSection[],
  estimatedTokens: number,
  warnings: readonly string[],
  validationSummary: AiContextValidationSummary
): AiContextReport => {
  const includedSections = sections.map((section) => section.name);
  const excludedSections = removedSections.map((section) => section.name);
  const trimmedTokens = removedSections.reduce(
    (total, section) => total + section.estimatedSavedTokens,
    0
  );

  return deepFreeze({
    includedSections,
    excludedSections,
    estimatedTokens,
    trimmedTokens,
    warnings: [...warnings],
    validationSummary,
  });
};
