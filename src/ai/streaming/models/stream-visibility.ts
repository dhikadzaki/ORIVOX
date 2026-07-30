export type StreamConsumerVisibility =
  | 'internal_only'
  | 'safe_external'
  | 'diagnostic_safe'
  | 'governance_safe'
  | 'redacted'
  | 'hidden';

export const STREAM_CONSUMER_VISIBILITIES = Object.freeze([
  'internal_only',
  'safe_external',
  'diagnostic_safe',
  'governance_safe',
  'redacted',
  'hidden',
] as const satisfies readonly StreamConsumerVisibility[]);

export const isStreamConsumerVisibility = (value: unknown): value is StreamConsumerVisibility =>
  typeof value === 'string' && STREAM_CONSUMER_VISIBILITIES.includes(value as StreamConsumerVisibility);

export const visibilityRank = (visibility: StreamConsumerVisibility): number => {
  switch (visibility) {
    case 'hidden': return 0;
    case 'redacted': return 1;
    case 'safe_external': return 2;
    case 'diagnostic_safe': return 3;
    case 'governance_safe': return 4;
    case 'internal_only': return 5;
  }
};
