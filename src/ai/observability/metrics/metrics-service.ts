import type { ObservabilityEvent } from '../events/index.js';
import { createTimelineService, type TimelineService, type TimelineSnapshot } from '../timeline/index.js';
import { MetricsError } from './metrics-errors.js';
import { createMetricsBuilder } from './metrics-builder.js';
import type { MetricsBuilder, MetricsBuildInput, MetricsBuildOptions, MetricsBuildResult, MetricsClock, MetricsPolicy, MetricsService, MetricsServiceDependencies } from './metrics.types.js';

export class DefaultMetricsService implements MetricsService {
  private readonly builder: MetricsBuilder;
  private readonly timelineService: TimelineService;
  private readonly clock?: MetricsClock;
  private readonly defaultPolicy: Partial<MetricsPolicy>;

  constructor(dependencies: MetricsServiceDependencies = {}) {
    if (dependencies.builder !== undefined && typeof dependencies.builder.build !== 'function') {
      throw new MetricsError({ code: 'METRICS_CONFIGURATION_ERROR', message: 'MetricsService requires a valid MetricsBuilder.' });
    }
    if (dependencies.timelineService !== undefined && typeof dependencies.timelineService.build !== 'function') {
      throw new MetricsError({ code: 'METRICS_CONFIGURATION_ERROR', message: 'MetricsService requires a valid TimelineService.' });
    }
    if (dependencies.clock !== undefined && typeof dependencies.clock.now !== 'function') {
      throw new MetricsError({ code: 'METRICS_CONFIGURATION_ERROR', message: 'MetricsService clock must expose now().' });
    }
    this.builder = dependencies.builder ?? createMetricsBuilder();
    this.timelineService = dependencies.timelineService ?? createTimelineService();
    this.clock = dependencies.clock;
    this.defaultPolicy = Object.freeze({ ...(dependencies.defaultPolicy ?? {}) });
  }

  private withDefaults(options: MetricsBuildOptions = {}): MetricsBuildOptions {
    const policy: Partial<MetricsPolicy> = { ...this.defaultPolicy, ...(options.policy ?? {}) };
    return {
      ...options,
      policy,
      createdAt: options.createdAt ?? this.clock?.now().toISOString(),
    };
  }

  build(input: MetricsBuildInput): MetricsBuildResult;
  build(timeline: TimelineSnapshot, options?: MetricsBuildOptions): MetricsBuildResult;
  build(input: MetricsBuildInput | TimelineSnapshot, options: MetricsBuildOptions = {}): MetricsBuildResult {
    if ('timeline' in input) {
      const resolved = this.withDefaults(input);
      return this.builder.build({ timeline: input.timeline, events: resolved.events, policy: resolved.policy, metadata: resolved.metadata, createdAt: resolved.createdAt });
    }
    return this.builder.build(input, this.withDefaults(options));
  }

  buildFromEvents(events: readonly ObservabilityEvent[], options: Omit<MetricsBuildOptions, 'events'> = {}): MetricsBuildResult {
    const resolved = this.withDefaults(options);
    const timeline = this.timelineService.build(events, { createdAt: resolved.createdAt }).timeline;
    return this.builder.build(timeline, { ...resolved, events });
  }
}

export const createMetricsService = (dependencies: MetricsServiceDependencies = {}): MetricsService => new DefaultMetricsService(dependencies);
