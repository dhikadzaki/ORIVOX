import type { ObservabilityEvent } from '../events/index.js';
import { createTimelineBuilder } from './timeline-builder.js';
import type { TimelineBuildOptions, TimelineBuildResult, TimelineService } from './timeline.types.js';

export class DefaultTimelineService implements TimelineService {
  private readonly builder = createTimelineBuilder();

  build(events: readonly ObservabilityEvent[], options: TimelineBuildOptions = {}): TimelineBuildResult {
    return this.builder.build(events, options);
  }

  buildForExecution(executionId: string, events: readonly ObservabilityEvent[], options: Omit<TimelineBuildOptions, 'executionId'> = {}): TimelineBuildResult {
    return this.builder.build(events, { ...options, executionId });
  }

  buildFromCollection(collection: { readonly executionId: string; readonly events: readonly ObservabilityEvent[] }, options: Omit<TimelineBuildOptions, 'executionId'> = {}): TimelineBuildResult {
    return this.buildForExecution(collection.executionId, collection.events, options);
  }
}

export const createTimelineService = (): TimelineService => new DefaultTimelineService();
