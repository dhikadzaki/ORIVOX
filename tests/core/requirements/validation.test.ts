import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { analyzeRequirementsDeterministically } from '../../../src/core/requirements/deterministic-analyzer.js';
import { runValidationPipeline } from '../../../src/core/requirements/validation-engine.js';
import { ValidationRegistry } from '../../../src/core/requirements/validation.types.js';
import type { RequirementsAnalysis } from '../../../src/core/requirements/requirements.types.js';

const NOW = '2026-07-27T12:00:00.000Z';
const analyze = (input: string): RequirementsAnalysis =>
  analyzeRequirementsDeterministically(input, { now: NOW });

const validInput = [
  'Goal: Build an order system.',
  'Actor: Customer, Admin',
  'FR: Customer must create orders.',
  'NFR: 99.9% uptime.',
  'Constraint: Node.js.',
].join('\n');

describe('validation schema rules', () => {
  it('passes a valid project', () => {
    const a = analyze(validInput);
    const report = runValidationPipeline(a);
    assert.equal(report.status, 'PASS');
    assert(report.summary.total >= 0);
    assert(report.metrics.ruleCount > 0);
  });

  it('detects missing project goal', () => {
    const a = analyze('The system must process orders.');
    const report = runValidationPipeline(a);
    assert(report.issues.some((i) => i.code === 'MISSING_GOAL'));
  });

  it('detects missing actors warning', () => {
    const a = analyze('Goal: Build a system.\nFR: System must process orders.');
    const report = runValidationPipeline(a);
    assert(report.issues.some((i) => i.code === 'MISSING_ACTORS'));
  });
});

describe('validation reference rules', () => {
  it('detects duplicate actors', () => {
    const a = analyze('Goal: Build system.\nActor: User\nFR: User must log in.');
    // Add a duplicate actor manually
    const clone = structuredClone(a);
    clone.actors.push(structuredClone(clone.actors[0]));
    const report = runValidationPipeline(clone);
    assert(report.issues.some((i) => i.code === 'DUPLICATE_ACTOR'));
  });

  it('detects unknown actor reference', () => {
    const a = analyze('Goal: Build system.\nActor: User\nFR: User must log in.');
    const clone = structuredClone(a);
    if (clone.functionalRequirements[0]) {
      clone.functionalRequirements[0].actorRefs = ['nonexistent-actor-id'];
    }
    const report = runValidationPipeline(clone);
    assert(report.issues.some((i) => i.code === 'UNKNOWN_REFERENCE'));
  });

  it('detects duplicate requirements', () => {
    const a = analyze('Goal: Build system.\nActor: User\nFR: User must log in.');
    const clone = structuredClone(a);
    if (clone.functionalRequirements[0]) {
      clone.functionalRequirements.push(structuredClone(clone.functionalRequirements[0]));
    }
    const report = runValidationPipeline(clone);
    assert(report.issues.some((i) => i.code === 'DUPLICATE_REQUIREMENT'));
  });
});

describe('validation confidence rules', () => {
  it('detects invalid confidence', () => {
    const a = analyze('Goal: Build system.\nActor: User\nFR: User must log in.');
    const clone = structuredClone(a);
    if (clone.projectGoal) clone.projectGoal.confidence = 1.5;
    const report = runValidationPipeline(clone);
    assert(report.issues.some((i) => i.code === 'INVALID_CONFIDENCE'));
  });

  it('accepts valid confidence range', () => {
    const a = analyze('Goal: Build system.\nActor: User\nFR: User must log in.');
    const clone = structuredClone(a);
    if (clone.projectGoal) clone.projectGoal.confidence = 0.5;
    const report = runValidationPipeline(clone);
    assert(!report.issues.some((i) => i.code === 'INVALID_CONFIDENCE'));
  });
});

describe('validation provenance rules', () => {
  it('detects invalid provenance kind', () => {
    const a = analyze('Goal: Build system.\nActor: User\nFR: User must log in.');
    const clone = structuredClone(a);
    if (clone.projectGoal) (clone.projectGoal.provenance as unknown as { kind: string }).kind = 'INVALID';
    const report = runValidationPipeline(clone);
    assert(report.issues.some((i) => i.code === 'INVALID_PROVENANCE'));
  });
});

describe('validation business rules', () => {
  it('detects conflicting business rules', () => {
    const a = analyze('Goal: Build system.\nActor: User\nFR: User must log in.');
    const clone = structuredClone(a);
    clone.businessRules = [
      { id: 'br1', value: 'Only admin can access', confidence: 1.0, provenance: { kind: 'USER_EXPLICIT', confirmation: 'CONFIRMED' as const, evidence: [] } },
      { id: 'br2', value: 'Anyone can access the system', confidence: 1.0, provenance: { kind: 'USER_EXPLICIT', confirmation: 'CONFIRMED' as const, evidence: [] } },
    ];
    const report = runValidationPipeline(clone);
    assert(report.issues.some((i) => i.code === 'CONFLICTING_RULES'));
  });
});

describe('validation config', () => {
  it('filters warnings when disabled', () => {
    const a = analyze('The system must process orders.');
    const all = runValidationPipeline(a, { enableWarnings: true });
    const filtered = runValidationPipeline(a, { enableWarnings: false });
    assert(all.issues.length > filtered.issues.length);
  });

  it('respects maxIssues limit', () => {
    const a = analyze('The system must process orders.');
    const report = runValidationPipeline(a, { maxIssues: 3 });
    assert(report.issues.length <= 3);
  });
});

describe('validation summary and metrics', () => {
  it('includes summary with counts', () => {
    const a = analyze('The system must process orders.');
    const report = runValidationPipeline(a);
    assert(typeof report.summary.total === 'number');
    assert(typeof report.summary.critical === 'number');
    assert(typeof report.summary.errors === 'number');
    assert(typeof report.summary.warnings === 'number');
  });

  it('includes metrics with execution info', () => {
    const a = analyze(validInput);
    const report = runValidationPipeline(a);
    assert(report.metrics.ruleCount > 0);
    assert(report.metrics.executedRules > 0);
    assert(report.metrics.durationMs >= 0);
    assert(report.metrics.validatedObjects >= 0);
  });

  it('returns FAIL status when critical issues exist', () => {
    const a = analyze('The system must process orders.');
    const clone = structuredClone(a);
    clone.businessRules = [
      { id: 'br1', value: 'Only admin can access', confidence: 1.0, provenance: { kind: 'USER_EXPLICIT', confirmation: 'CONFIRMED' as const, evidence: [] } },
      { id: 'br2', value: 'Anyone can access the system', confidence: 1.0, provenance: { kind: 'USER_EXPLICIT', confirmation: 'CONFIRMED' as const, evidence: [] } },
    ];
    const report = runValidationPipeline(clone);
    assert.equal(report.status, 'FAIL');
  });
});

describe('validation registry', () => {
  it('allows custom rule registration', () => {
    const registry = new ValidationRegistry();
    assert.equal(registry.count(), 0);
    registry.register({
      id: 'custom-test',
      category: 'schema',
      evaluate: () => [{
        code: 'INVALID_SCHEMA_VERSION',
        severity: 'ERROR',
        category: 'schema',
        message: 'custom',
        path: '$',
      }],
    });
    assert.equal(registry.count(), 1);
    assert.throws(() => registry.register({
      id: 'custom-test',
      category: 'schema',
      evaluate: () => [],
    }));
  });

  it('supports default registry in engine', () => {
    const a = analyze(validInput);
    const report = runValidationPipeline(a, {}, undefined);
    assert(report.metrics.ruleCount > 0);
  });
});
