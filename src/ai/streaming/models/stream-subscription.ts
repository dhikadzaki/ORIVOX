import type { StreamDeliveryMode } from './stream-delivery-mode.js';
import type { StreamMetadata } from './stream-metadata.js';
import type { StreamConsumerVisibility } from './stream-visibility.js';

export type StreamSubscription = Readonly<{
  subscriptionId: string;
  channelId: string;
  consumerId: string;
  deliveryMode: StreamDeliveryMode;
  visibility: StreamConsumerVisibility;
  active: boolean;
  metadata: StreamMetadata;
}>;
