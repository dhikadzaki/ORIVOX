export type StreamResumePlan = Readonly<{
  streamId: string;
  executionId: string;
  fromSequence: number;
  expectedNextSequence: number;
  mode: 'replay' | 'resume' | 'snapshot';
  safeMessage: string;
}>;

export const createStreamResumePlan = (details: StreamResumePlan): StreamResumePlan =>
  Object.freeze({ ...details });
