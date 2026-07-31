import { checkPostflightSafety } from './postflight-safety.js';
import { checkPreflightSafety } from './preflight-safety.js';
import type {
  PostflightSafetyInput,
  PostflightSafetyResult,
  PreflightSafetyInput,
  PreflightSafetyResult,
  SafetyConfigInput,
  SafetyEngine,
} from './safety.types.js';
import type { ParserJsonValue } from '../parser/parser.types.js';

export const createSafetyEngine = (
  config?: SafetyConfigInput
): SafetyEngine => ({
  checkPreflight: (input: PreflightSafetyInput): PreflightSafetyResult =>
    checkPreflightSafety({
      ...input,
      config: input.config ?? config,
    }),
  checkPostflight: <T = ParserJsonValue>(input: PostflightSafetyInput<T>): PostflightSafetyResult =>
    checkPostflightSafety({
      ...input,
      config: input.config ?? config,
    }),
});
