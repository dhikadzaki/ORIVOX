import type { MetricsSnapshot } from '../metrics/index.js';
import type { TimelineSnapshot } from '../timeline/index.js';
import { DiagnosticError } from './diagnostic-errors.js';
import { createDiagnosticsBuilder } from './diagnostic-builder.js';
import type { DiagnosticsBuilder, DiagnosticsBuildInput, DiagnosticsBuildOptions, DiagnosticsClock, DiagnosticsPolicy, DiagnosticsResult, DiagnosticsService, DiagnosticsServiceDependencies } from './diagnostics.types.js';

export class DefaultDiagnosticsService implements DiagnosticsService {
  private readonly builder: DiagnosticsBuilder;
  private readonly clock?: DiagnosticsClock;
  private readonly defaultPolicy: Partial<DiagnosticsPolicy>;

  constructor(dependencies: DiagnosticsServiceDependencies = {}) {
    if (dependencies.builder !== undefined && typeof dependencies.builder.build !== 'function') {
      throw new DiagnosticError({ code: 'DIAGNOSTICS_CONFIGURATION_ERROR', message: 'DiagnosticsService requires a valid DiagnosticsBuilder.' });
    }
    if (dependencies.clock !== undefined && typeof dependencies.clock.now !== 'function') {
      throw new DiagnosticError({ code: 'DIAGNOSTICS_CONFIGURATION_ERROR', message: 'DiagnosticsService clock must expose now().' });
    }
    this.builder = dependencies.builder ?? createDiagnosticsBuilder(dependencies.rules);
    this.clock = dependencies.clock;
    this.defaultPolicy = Object.freeze({ ...(dependencies.defaultPolicy ?? {}) });
  }

  private withDefaults(options: DiagnosticsBuildOptions = {}): DiagnosticsBuildOptions {
    return {
      ...options,
      policy: { ...this.defaultPolicy, ...(options.policy ?? {}) },
      createdAt: options.createdAt ?? this.clock?.now().toISOString(),
    };
  }

  build(input: DiagnosticsBuildInput): DiagnosticsResult;
  build(timeline: TimelineSnapshot, metrics: MetricsSnapshot, options?: DiagnosticsBuildOptions): DiagnosticsResult;
  build(input: DiagnosticsBuildInput | TimelineSnapshot, metrics?: MetricsSnapshot, options: DiagnosticsBuildOptions = {}): DiagnosticsResult {
    if ('timeline' in input) {
      const resolved = this.withDefaults(input);
      return this.builder.build({ timeline: input.timeline, metrics: input.metrics, policy: resolved.policy, rules: resolved.rules, metadata: resolved.metadata, createdAt: resolved.createdAt, clock: input.clock });
    }
    if (metrics === undefined) {
      throw new DiagnosticError({ code: 'DIAGNOSTICS_METRICS_REQUIRED', message: 'DiagnosticsService build requires MetricsSnapshot.' });
    }
    const resolved = this.withDefaults(options);
    return this.builder.build({ timeline: input, metrics, policy: resolved.policy, rules: resolved.rules, metadata: resolved.metadata, createdAt: resolved.createdAt });
  }
}

export const createDiagnosticsService = (dependencies: DiagnosticsServiceDependencies = {}): DiagnosticsService => new DefaultDiagnosticsService(dependencies);
