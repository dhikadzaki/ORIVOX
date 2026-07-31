export type StreamBufferPolicy = Readonly<{
  enabled: boolean;
  maxBufferedEvents: number;
  retainEmittedEvents: boolean;
  preserveRequiredEvents: boolean;
}>;

export const DEFAULT_STREAM_BUFFER_POLICY: StreamBufferPolicy = Object.freeze({
  enabled: true,
  maxBufferedEvents: 1000,
  retainEmittedEvents: true,
  preserveRequiredEvents: true,
});
