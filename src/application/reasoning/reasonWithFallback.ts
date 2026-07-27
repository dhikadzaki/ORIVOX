import {
  ReasoningProvider,
  ReasoningRequest,
  ReasoningResponse,
  safeProviderIdentifier,
  serializeProviderError,
} from '../../core/reasoning/engine.js';

export interface ReasoningDiagnostic {
  level: 'warning';
  message: string;
  error?: ReturnType<typeof serializeProviderError>;
}

export interface ReasoningOutcome {
  response: ReasoningResponse;
  warnings: readonly string[];
  diagnostic?: ReasoningDiagnostic;
}

export interface ReasonWithFallbackOptions {
  provider: ReasoningProvider;
  request: ReasoningRequest;
  deterministic: () => string | Promise<string>;
  recordDiagnostic?: (diagnostic: ReasoningDiagnostic) => void;
}

export const reasonWithFallback = async (
  options: ReasonWithFallbackOptions
): Promise<ReasoningOutcome> => {
  if (options.provider.name === 'noop') {
    const message =
      'No AI provider is configured; deterministic reasoning was used.';
    const diagnostic: ReasoningDiagnostic = { level: 'warning', message };
    options.recordDiagnostic?.(diagnostic);
    return {
      response: {
        result: await options.deterministic(),
        provider: 'deterministic',
        deterministic: true,
        source: 'deterministic',
        meta: {},
      },
      warnings: Object.freeze([message]),
      diagnostic,
    };
  }

  try {
    const response = await options.provider.analyze(options.request);
    return {
      response: {
        ...response,
        deterministic: false,
        source: 'ai',
      },
      warnings: Object.freeze([]),
    };
  } catch (error) {
    const serialized = serializeProviderError(error);
    const attemptedProvider = safeProviderIdentifier(options.provider.name);
    const message = `${attemptedProvider} reasoning failed (${serialized.code}); deterministic fallback was used.`;
    const diagnostic: ReasoningDiagnostic = {
      level: 'warning',
      message,
      error: serialized,
    };
    options.recordDiagnostic?.(diagnostic);
    return {
      response: {
        result: await options.deterministic(),
        provider: 'deterministic',
        deterministic: true,
        source: 'deterministic-fallback',
        fallbackError: serialized,
        meta: { attemptedProvider },
      },
      warnings: Object.freeze([message]),
      diagnostic,
    };
  }
};
