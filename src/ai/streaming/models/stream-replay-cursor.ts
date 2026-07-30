export type StreamReplayCursor = Readonly<{
  streamId: string;
  executionId: string;
  afterSequence?: number;
  fromSequence?: number;
  eventId?: string;
  deliveryMode: 'replay' | 'snapshot';
}>;

export const createStreamReplayCursor = (cursor: StreamReplayCursor): StreamReplayCursor =>
  Object.freeze({ ...cursor });
