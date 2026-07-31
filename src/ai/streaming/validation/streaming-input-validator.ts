import { validateStreamBackpressurePolicy } from '../backpressure/index.js';
import type { StreamControllerInput } from '../controller/index.js';
import { isStreamMetadata } from '../models/index.js';
import { validateStreamingSecurity } from './streaming-security-validator.js';
import { validateStreamingSerialization } from './streaming-serialization-validator.js';
import { createStreamingValidationResult, streamingValidationError, type StreamingValidationResult } from './streaming-validation-result.js';
import type { StreamErrorPayload, StreamWarningPayload } from '../models/index.js';

export const validateStreamingInput = (input: StreamControllerInput): StreamingValidationResult => {
  const warnings: StreamWarningPayload[] = [];
  const errors: StreamErrorPayload[] = [];
  if (input.streamId.trim().length === 0) errors.push(streamingValidationError('STREAM_INPUT_STREAM_ID_REQUIRED', 'streamId is required.'));
  if (input.executionId.trim().length === 0) errors.push(streamingValidationError('STREAM_INPUT_EXECUTION_ID_REQUIRED', 'executionId is required.'));
  if (!Number.isInteger(input.initialSequence ?? 0) || (input.initialSequence ?? 0) < 0) errors.push(streamingValidationError('STREAM_INPUT_SEQUENCE_INVALID', 'initialSequence must be a non-negative integer.'));
  for (const policyError of validateStreamBackpressurePolicy({
    enabled: input.backpressurePolicy?.enabled ?? true,
    maxBufferedEvents: input.backpressurePolicy?.maxBufferedEvents ?? 1000,
    highWatermark: input.backpressurePolicy?.highWatermark ?? 800,
    lowWatermark: input.backpressurePolicy?.lowWatermark ?? 400,
    strategy: input.backpressurePolicy?.strategy ?? 'buffer',
    emitWarningOnBackpressure: input.backpressurePolicy?.emitWarningOnBackpressure ?? true,
    emitErrorOnOverflow: input.backpressurePolicy?.emitErrorOnOverflow ?? true,
  })) {
    errors.push(streamingValidationError('STREAM_INPUT_BACKPRESSURE_POLICY_INVALID', policyError));
  }
  input.sourceMappings.forEach((mapping, index) => {
    if (!isStreamMetadata(mapping.metadata)) errors.push(streamingValidationError('STREAM_INPUT_METADATA_INVALID', `sourceMappings.${index}.metadata is invalid.`));
  });
  const security = validateStreamingSecurity(input);
  const serialization = validateStreamingSerialization(input);
  return createStreamingValidationResult(
    Object.freeze([...warnings, ...security.warnings, ...serialization.warnings]),
    Object.freeze([...errors, ...security.errors, ...serialization.errors]),
  );
};
