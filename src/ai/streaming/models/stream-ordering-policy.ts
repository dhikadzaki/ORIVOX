export type StreamOrderingPolicy = Readonly<{
  preserveInputOrder: boolean;
  sortBySequence: boolean;
  terminalEventsLast: boolean;
  rejectDuplicateSequence: boolean;
}>;

export const DEFAULT_STREAM_ORDERING_POLICY: StreamOrderingPolicy = Object.freeze({
  preserveInputOrder: true,
  sortBySequence: true,
  terminalEventsLast: true,
  rejectDuplicateSequence: true,
});
