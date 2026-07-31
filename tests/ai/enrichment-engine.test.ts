import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  checkPostflightSafety,
  enrichAiResult,
  parseAiResponse,
  type RequirementsEnrichmentOutput,
} from '../../src/ai/index.js';
import type { AiResponse } from '../../src/ai/provider/index.js';
import { runRequirementsPipeline } from '../../src/core/requirements/pipeline.js';
import type { PipelineResult } from '../../src/core/requirements/pipeline.types.js';

const REQUIREMENTS_INPUT = [
  'Goal: Build an order management system.',
  'Problem Statement: Customers cannot track orders.',
  'Actors: Customer, Admin',
  'Stakeholders: Operations',
  'Functional Requirement: Customer must create orders.',
  'Functional Requirement: Admin must update order status.',
  'Business Rule: Orders cannot be cancelled after shipment.',
  'Constraint: Use PostgreSQL.',
  'Entity: Order.',
].join('\n');

const NOW = '2026-01-01T00:00:00.000Z';

const analysis = (): PipelineResult => runRequirementsPipeline(REQUIREMENTS_INPUT);

const response = (content: string): AiResponse => ({
  content,
  provider: 'test-provider',
  model: 'test-model',
});

const outputFixture = (
  overrides: Partial<RequirementsEnrichmentOutput> = {}
): RequirementsEnrichmentOutput => ({
  templateId: 'requirements-enrichment',
  templateVersion: '1.0.0',
  executiveSummary: 'Order management system for customers and admins.',
  suggestions: {
    risks: [
      {
        description: 'Order status changes may need audit history.',
        evidence: ['Admin must update order status.'],
      },
    ],
    missingRequirements: [
      {
        requirement: 'The system should expose order history to customers.',
        reason: 'Customers cannot track orders.',
      },
    ],
    architectureSuggestions: [
      {
        suggestion: 'Separate order write workflows from order read tracking views.',
        rationale: 'Customers need tracking while admins update status.',
      },
    ],
    technologySuggestions: [
      {
        technology: 'PostgreSQL',
        reason: 'The deterministic constraints already require PostgreSQL.',
      },
    ],
    improvementRecommendations: [
      {
        recommendation: 'Add explicit shipment lifecycle states.',
        benefit: 'Clarifies when cancellation is no longer allowed.',
      },
    ],
    clarificationRecommendations: [
      {
        question: 'Which order statuses should customers be able to see?',
        reason: 'Tracking visibility is not fully specified.',
      },
    ],
  },
  ...overrides,
});

const parsedOutput = (output: RequirementsEnrichmentOutput = outputFixture()) =>
  parseAiResponse<RequirementsEnrichmentOutput>(response(JSON.stringify(output)));

describe('AI enrichment engine', () => {
  it('supports deterministic-only mode without mutating input', () => {
    const deterministic = analysis();
    const snapshot = structuredClone(deterministic);
    const parserResult = parsedOutput();
    const safety = checkPostflightSafety({ parserResult, deterministic });

    const result = enrichAiResult({
      deterministic,
      parserResult,
      safety,
      config: { enabled: false },
      now: NOW,
    });

    assert.equal(result.enrichmentMode, 'deterministic-only');
    assert.equal(result.aiSuggestions.length, 0);
    assert.equal(result.executiveSummary, undefined);
    assert.deepEqual(deterministic, snapshot);
    assert.notEqual(result.deterministic, deterministic);
    assert(Object.isFrozen(result));
    assert(Object.isFrozen(result.deterministic));
  });

  it('maps safe parsed output into additive suggested AI enrichment', () => {
    const deterministic = analysis();
    const parserResult = parsedOutput();
    const safety = checkPostflightSafety({ parserResult, deterministic });

    const first = enrichAiResult({
      deterministic,
      parserResult,
      safety,
      config: { enabled: true, maxPerCategory: 5 },
      now: NOW,
    });
    const second = enrichAiResult({
      deterministic,
      parserResult,
      safety,
      config: { enabled: true, maxPerCategory: 5 },
      now: NOW,
    });

    assert.equal(first.enrichmentMode, 'ai-enriched');
    assert.equal(first.executiveSummary, 'Order management system for customers and admins.');
    assert.equal(first.aiSuggestions.some((suggestion) => suggestion.category === 'risk-suggestion'), true);
    assert.equal(first.aiSuggestions.every((suggestion) => suggestion.status === 'suggested'), true);
    assert.equal(first.aiSuggestions.some((suggestion) => suggestion.status === 'accepted'), false);
    assert.equal(first.aiSuggestions[0]?.provenance.provider, 'test-provider');
    assert.equal(first.aiSuggestions[0]?.provenance.model, 'test-model');
    assert.equal(first.aiSuggestions[0]?.provenance.timestamp, NOW);
    assert.deepEqual(first.aiSuggestions.map((suggestion) => suggestion.id), second.aiSuggestions.map((suggestion) => suggestion.id));
    assert(first.aiSuggestions.some((suggestion) => suggestion.evidence !== undefined));
  });

  it('applies category filtering, deduplication, and max-per-category limits', () => {
    const deterministic = analysis();
    const parserResult = parsedOutput(outputFixture({
      suggestions: {
        ...outputFixture().suggestions,
        risks: [
          { description: 'First risk.', evidence: ['one'] },
          { description: 'First risk.', evidence: ['duplicate'] },
          { description: 'Second risk.', evidence: ['two'] },
        ],
      },
    }));
    const safety = checkPostflightSafety({ parserResult, deterministic });

    const result = enrichAiResult({
      deterministic,
      parserResult,
      safety,
      config: { enabled: true, categories: ['risk-suggestion'], maxPerCategory: 1 },
      now: NOW,
    });

    assert.equal(result.aiSuggestions.length, 1);
    assert.equal(result.aiSuggestions[0]?.category, 'risk-suggestion');
    assert.equal(result.report.rejectedSuggestions, 1);
    assert.equal(result.report.byCategory['risk-suggestion'], 1);
    assert.equal(result.report.skippedCategories.includes('technology-suggestion'), true);
  });

  it('falls back when parser output is unavailable', () => {
    const deterministic = analysis();
    const parserResult = parseAiResponse<RequirementsEnrichmentOutput>(response('{"templateId": }'));

    const result = enrichAiResult({
      deterministic,
      parserResult,
      config: { enabled: true },
      now: NOW,
    });

    assert.equal(result.enrichmentMode, 'ai-fallback');
    assert.equal(result.aiSuggestions.length, 0);
    assert.equal(result.report.parserSuccess, false);
    assert(result.warnings.length > 0);
  });

  it('does not activate suggestions when postflight safety rejects the AI output', () => {
    const deterministic = analysis();
    const parserResult = parsedOutput(outputFixture({
      suggestions: {
        ...outputFixture().suggestions,
        technologySuggestions: [
          {
            technology: 'Use MongoDB instead of PostgreSQL for order storage.',
            reason: 'This contradicts the deterministic PostgreSQL constraint.',
          },
        ],
      },
    }));
    const safety = checkPostflightSafety({ parserResult, deterministic });

    const result = enrichAiResult({
      deterministic,
      parserResult,
      safety,
      config: { enabled: true },
      now: NOW,
    });

    assert.equal(safety.disposition, 'reject');
    assert.equal(result.enrichmentMode, 'ai-fallback');
    assert.equal(result.aiSuggestions.length, 0);
    assert(result.report.rejectedSuggestions > 0);
    assert(result.report.rejected.every((suggestion) => suggestion.status === 'rejected'));
  });
});
