import { ExecutionReportError } from './report-errors.js';
import { createExecutionReportBuilder } from './report-builder.js';
import type { DiagnosticsSnapshot } from '../diagnostics/index.js';
import type { MetricsSnapshot } from '../metrics/index.js';
import type { TimelineSnapshot } from '../timeline/index.js';
import type { ExecutionReportBuildInput, ExecutionReportBuildOptions, ExecutionReportBuildResult, ExecutionReportBuilder, ExecutionReportClock, ExecutionReportPolicy, ExecutionReportService, ExecutionReportServiceDependencies } from './report.types.js';

export class DefaultExecutionReportService implements ExecutionReportService {
  private readonly builder: ExecutionReportBuilder;
  private readonly clock?: ExecutionReportClock;
  private readonly defaultPolicy: Partial<ExecutionReportPolicy>;

  constructor(dependencies: ExecutionReportServiceDependencies = {}) {
    if (dependencies.builder !== undefined && typeof dependencies.builder.build !== 'function') {
      throw new ExecutionReportError({ code: 'REPORT_CONFIGURATION_ERROR', message: 'ExecutionReportService requires a valid ExecutionReportBuilder.' });
    }
    if (dependencies.clock !== undefined && typeof dependencies.clock.now !== 'function') {
      throw new ExecutionReportError({ code: 'REPORT_CONFIGURATION_ERROR', message: 'ExecutionReportService clock must expose now().' });
    }
    this.builder = dependencies.builder ?? createExecutionReportBuilder();
    this.clock = dependencies.clock;
    this.defaultPolicy = Object.freeze({ ...(dependencies.defaultPolicy ?? {}) });
  }

  private withDefaults(options: ExecutionReportBuildOptions & { readonly policy?: Partial<ExecutionReportPolicy>; readonly clock?: ExecutionReportClock } = {}): ExecutionReportBuildOptions & { readonly policy: Partial<ExecutionReportPolicy>; readonly clock?: ExecutionReportClock } {
    return {
      ...options,
      policy: Object.freeze({ ...this.defaultPolicy, ...(options.policy ?? {}) }),
      clock: options.clock ?? this.clock,
      createdAt: options.createdAt ?? options.clock?.now().toISOString() ?? this.clock?.now().toISOString(),
    };
  }

  build(input: ExecutionReportBuildInput): ExecutionReportBuildResult;
  build(timeline: TimelineSnapshot, metrics: MetricsSnapshot, diagnostics: DiagnosticsSnapshot, options?: ExecutionReportBuildOptions): ExecutionReportBuildResult;
  build(input: ExecutionReportBuildInput | TimelineSnapshot, metrics?: MetricsSnapshot, diagnostics?: DiagnosticsSnapshot, options: ExecutionReportBuildOptions = {}): ExecutionReportBuildResult {
    if ('timeline' in input) {
      const resolved = this.withDefaults(input);
      return this.builder.build({
        timeline: input.timeline,
        metrics: input.metrics,
        diagnostics: input.diagnostics,
        policy: resolved.policy,
        metadata: resolved.metadata,
        clock: resolved.clock,
        schemaVersion: resolved.schemaVersion,
        title: resolved.title,
        executionLabel: resolved.executionLabel,
        createdAt: resolved.createdAt,
      });
    }
    if (metrics === undefined || diagnostics === undefined) {
      throw new ExecutionReportError({ code: 'REPORT_INPUT_INVALID', message: 'ExecutionReportService.build requires timeline, metrics, and diagnostics snapshots.' });
    }
    const resolved = this.withDefaults(options);
    return this.builder.build({
      timeline: input,
      metrics,
      diagnostics,
      policy: resolved.policy,
      metadata: resolved.metadata,
      clock: resolved.clock,
      schemaVersion: resolved.schemaVersion,
      title: resolved.title,
      executionLabel: resolved.executionLabel,
      createdAt: resolved.createdAt,
    });
  }
}

export const createExecutionReportService = (dependencies: ExecutionReportServiceDependencies = {}): ExecutionReportService => new DefaultExecutionReportService(dependencies);
