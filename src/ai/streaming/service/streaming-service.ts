import { createStreamController, type StreamControllerInput, type StreamControllerResult } from '../controller/index.js';
import { validateStreamingInput, validateStreamingOutput, type StreamingValidationResult } from '../validation/index.js';

export type StreamingServiceResult = Readonly<{
  processed: boolean;
  inputValidation: StreamingValidationResult;
  outputValidation?: StreamingValidationResult;
  controllerResult?: StreamControllerResult;
}>;

export type StreamingService = Readonly<{
  run(input: StreamControllerInput): StreamingServiceResult;
}>;

export const createStreamingService = (): StreamingService => ({
  run: (input) => {
    const inputValidation = validateStreamingInput(input);
    if (!inputValidation.valid) {
      return Object.freeze({ processed: false, inputValidation });
    }
    const controllerResult = createStreamController().process(input);
    const outputValidation = validateStreamingOutput(controllerResult);
    return Object.freeze({ processed: outputValidation.valid, inputValidation, outputValidation, controllerResult });
  },
});

export const streamingService = createStreamingService();
