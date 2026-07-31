import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  ConfidenceError,
  DEFAULT_AI_CONFIDENCE_FACTOR_WEIGHTS,
  applyAiConfidenceToSuggestions,
  checkPostflightSafety,
  createSafetyReport,
  createSafetyThreat,
  enrichAiResult,
  labelConfidenceScore,
  parseAiResponse,
  resolveAiConfidencePolicy,
  resolveSafetyConfig,
  scoreAiConfidence,
  scoreAiSuggestions,
  type AiEnrichmentSuggestion,
  type PostflightSafetyResult,
  type RequirementsEnrichmentOutput,
} from '../../src/ai/index.js';
import type { AiResponse } from '../../src/ai/provider/index.js';
import { runRequirementsPipeline } from '../../src/core/requirements/pipeline.js';

const NOW = '2026-01-01T00:00:00.000Z';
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

const deterministic = () => runRequirementsPipeline(REQUIREMENTS_INPUT);

const aiResponse = (content: string): AiResponse => ({
  content,
  provider: 'test-provider',
  model: 'test-model',
});

const enrichmentOutput = (overrides: Partial<RequirementsEnrichmentOutput> = {}): RequirementsEnrichmentOutput => ({
  templateId: 'requirements-enrichment',
  templateVersion: '1.0.0',
  executiveSummary: 'Order management system for customers and admins.',
  suggestions: {
    risks: [{ description: 'Admin order status changes need audit history.', evidence: ['Admin must update order status.'] }],
    missingRequirements: [{ requirement: 'The system should expose order history to customers.', reason: 'Customers cannot track orders.' }],
    architectureSuggestions: [{ suggestion: 'Separate order write workflows from order read tracking views.', rationale: 'Customers need tracking while admins update status.' }],
    technologySuggestions: [{ technology: 'PostgreSQL', reason: 'The deterministic constraints already require PostgreSQL.' }],
    improvementRecommendations: [{ recommendation: 'Add explicit shipment lifecycle states.', benefit: 'Clarifies when cancellation is no longer allowed.' }],
    clarificationRecommendations: [{ question: 'Which order statuses should customers be able to see?', reason: 'Tracking visibility is not fully specified.' }],
  },
  ...overrides,
});

const parsed = (output = enrichmentOutput()) =>
  parseAiResponse<RequirementsEnrichmentOutput>(aiResponse(JSON.stringify(output)));

const enriched = (output = enrichmentOutput()) => {
  const base = deterministic();
  const parserResult = parsed(output);
  const safety = checkPostflightSafety({ parserResult, deterministic: base });
  const result = enrichAiResult({
    deterministic: base,
    parserResult,
    safety,
    config: { enabled: true, maxPerCategory: 10 },
    now: NOW,
  });
  return { base, parserResult, safety, result };
};

const suggestion = (overrides: Partial<AiEnrichmentSuggestion> = {}): AiEnrichmentSuggestion => ({
  id: 'ai-enrichment-test',
  category: 'architecture-suggestion',
  value: 'Separate order write workflows from order read tracking views.',
  detail: 'Customers need tracking while admins update status.',
  confidence: 0,
  provenance: {
    provider: 'provider-a',
    model: 'model-a',
    timestamp: NOW,
    parserPath: '$.suggestions.architectureSuggestions[0].suggestion',
    templateId: 'requirements-enrichment',
    templateVersion: '1.0.0',
  },
  evidence: ['Customers cannot track orders.', 'Admin must update order status.'],
  groundingStatus: 'partially-grounded',
  warnings: [],
  status: 'suggested',
  ...overrides,
});

const safetyWithDisposition = (disposition: PostflightSafetyResult['disposition']): PostflightSafetyResult => {
  const threat = disposition === 'allow'
    ? undefined
    : createSafetyThreat({
      type: disposition === 'reject' ? 'conflicting-claim' : 'ungrounded-claim',
      severity: disposition === 'require-review' ? 'medium' : 'low',
      stage: 'postflight',
      ruleId: `test-${disposition}`,
      location: '$.suggestions.architectureSuggestions[0].suggestion',
      detail: `Fixture ${disposition}`,
    });
  const report = createSafetyReport({
    stage: 'postflight',
    threats: threat === undefined ? [] : [threat],
    checksExecuted: ['test'],
    checksSkipped: [],
    config: resolveSafetyConfig(),
    inputSize: 0,
    outputSize: 0,
  });
  return {
    ...report,
    stage: 'postflight',
    disposition,
    passed: disposition === 'allow' || disposition === 'allow-with-warning',
    grounding: {
      status: 'partially-grounded',
      claims: [],
      summary: { grounded: 0, partiallyGrounded: 1, unverified: 0, conflicting: 0, notApplicable: 0 },
      threats: [],
    },
    report: { ...report, disposition, passed: disposition === 'allow' || disposition === 'allow-with-warning' },
  };
};

const factorScore = (confidence: ReturnType<typeof scoreAiSuggestions>, name: string): number =>
  confidence.bySuggestion[0]?.factors.find((factor) => factor.name === name)?.score ?? -1;

describe('AI confidence labels and policy', () => {
  it('maps explicit label boundaries', () => {
    assert.equal(labelConfidenceScore(0), 'zero');
    assert.equal(labelConfidenceScore(0.01), 'low');
    assert.equal(labelConfidenceScore(0.49), 'low');
    assert.equal(labelConfidenceScore(0.5), 'medium');
    assert.equal(labelConfidenceScore(0.79), 'medium');
    assert.equal(labelConfidenceScore(0.8), 'high');
    assert.equal(labelConfidenceScore(1), 'high');
  });

  it('validates immutable factor weights that sum to 1.0', () => {
    const policy = resolveAiConfidencePolicy();
    const total = Object.values(DEFAULT_AI_CONFIDENCE_FACTOR_WEIGHTS).reduce((sum, weight) => sum + weight, 0);

    assert.equal(total, 1);
    assert(Object.isFrozen(policy));
    assert(Object.isFrozen(policy.factorWeights));
    assert.throws(
      () => resolveAiConfidencePolicy({ factorWeights: { ...DEFAULT_AI_CONFIDENCE_FACTOR_WEIGHTS, grounding: 0.5 } }),
      (error: unknown) => error instanceof ConfidenceError && error.code === 'INVALID_FACTOR_WEIGHT'
    );
  });
});

describe('AI confidence factor scoring', () => {
  it('assigns stable per-suggestion confidence and explanations', () => {
    const { parserResult, safety, result } = enriched();
    const first = scoreAiConfidence({ enrichedResult: result, parserResult, safety });
    const second = scoreAiConfidence({ enrichedResult: result, parserResult, safety });

    assert.equal(first.bySuggestion.length, result.aiSuggestions.length);
    assert.deepEqual(first, second);
    assert(first.bySuggestion.every((item) => item.score >= 0 && item.score <= 1));
    assert(first.bySuggestion.every((item) => item.explanation.length > 0));
    assert.equal(first.separationStatement.includes('separately'), true);
  });

  it('maps grounding states deterministically', () => {
    for (const [status, expected] of [
      ['grounded', 1],
      ['partially-grounded', 0.7],
      ['unverified', 0.35],
      ['not-applicable', 0.6],
      ['conflicting', 0],
    ] as const) {
      const report = scoreAiSuggestions({
        suggestions: [suggestion({ groundingStatus: status })],
        deterministicConfidence: 0.8,
        parserResult: parsed(),
        safety: safetyWithDisposition('allow'),
      });
      assert.equal(factorScore(report, 'grounding'), expected);
    }
  });

  it('deduplicates evidence and does not reward quantity alone', () => {
    const duplicate = scoreAiSuggestions({
      suggestions: [suggestion({ evidence: ['same evidence', 'same evidence'] })],
      deterministicConfidence: 0.8,
      parserResult: parsed(),
      safety: safetyWithDisposition('allow'),
    });
    const diverse = scoreAiSuggestions({
      suggestions: [suggestion({ evidence: ['first evidence', 'second evidence'] })],
      deterministicConfidence: 0.8,
      parserResult: parsed(),
      safety: safetyWithDisposition('allow'),
    });

    assert.equal(factorScore(duplicate, 'evidence'), 0.6);
    assert.equal(factorScore(diverse, 'evidence'), 0.9);
  });

  it('scores concrete suggestions above vague placeholder suggestions', () => {
    const concrete = scoreAiSuggestions({
      suggestions: [suggestion()],
      deterministicConfidence: 0.8,
      parserResult: parsed(),
      safety: safetyWithDisposition('allow'),
    });
    const vague = scoreAiSuggestions({
      suggestions: [suggestion({ value: 'Improve the system.', detail: undefined, evidence: [] })],
      deterministicConfidence: 0.8,
      parserResult: parsed(),
      safety: safetyWithDisposition('allow'),
    });

    assert(factorScore(concrete, 'specificity') > factorScore(vague, 'specificity'));
    assert.equal(factorScore(vague, 'specificity'), 0.2);
  });

  it('accepts unicode suggestion text without changing deterministic inputs', () => {
    const input = suggestion({ value: 'Tambahkan audit status pesanan café.', detail: 'Memperjelas riwayat perubahan status.' });
    const snapshot = structuredClone(input);
    const report = scoreAiSuggestions({
      suggestions: [input],
      deterministicConfidence: 0.8,
      parserResult: parsed(),
      safety: safetyWithDisposition('allow'),
    });

    assert(report.bySuggestion[0]!.score > 0);
    assert.deepEqual(input, snapshot);
    assert(Object.isFrozen(report));
  });
});

describe('AI confidence safety, parser, provenance, and caps', () => {
  it('applies safety mapping, require-review cap, reject override, and critical override', () => {
    const requireReview = scoreAiSuggestions({
      suggestions: [suggestion()],
      deterministicConfidence: 0.8,
      parserResult: parsed(),
      safety: safetyWithDisposition('require-review'),
    });
    const reject = scoreAiSuggestions({
      suggestions: [suggestion()],
      deterministicConfidence: 0.8,
      parserResult: parsed(),
      safety: safetyWithDisposition('reject'),
    });
    const criticalThreat = createSafetyThreat({ type: 'credential-exposure', severity: 'critical', stage: 'postflight', ruleId: 'critical', location: '$.x', detail: 'critical' });
    const criticalReport = createSafetyReport({ stage: 'postflight', threats: [criticalThreat], checksExecuted: ['test'], checksSkipped: [], config: resolveSafetyConfig(), inputSize: 0, outputSize: 0 });
    const critical = scoreAiSuggestions({
      suggestions: [suggestion()],
      deterministicConfidence: 0.8,
      parserResult: parsed(),
      safety: { ...criticalReport, stage: 'postflight', grounding: { status: 'grounded', claims: [], summary: { grounded: 1, partiallyGrounded: 0, unverified: 0, conflicting: 0, notApplicable: 0 }, threats: [] }, report: criticalReport },
    });

    assert.equal(factorScore(requireReview, 'safety'), 0.35);
    assert(requireReview.bySuggestion[0]!.score <= 0.49);
    assert.equal(reject.bySuggestion[0]!.score, 0);
    assert.equal(critical.bySuggestion[0]!.score, 0);
  });

  it('uses parser quality without duplicating parser validation', () => {
    const clean = scoreAiSuggestions({ suggestions: [suggestion()], deterministicConfidence: 0.8, parserResult: parsed(), safety: safetyWithDisposition('allow') });
    const recoveredParser = parseAiResponse<RequirementsEnrichmentOutput>(aiResponse(['```json', JSON.stringify(enrichmentOutput()), '```'].join('\n')));
    const recovered = scoreAiSuggestions({ suggestions: [suggestion()], deterministicConfidence: 0.8, parserResult: recoveredParser, safety: safetyWithDisposition('allow') });
    const failedParser = parseAiResponse<RequirementsEnrichmentOutput>(aiResponse('{"templateId": }'));
    const failed = scoreAiSuggestions({ suggestions: [suggestion()], deterministicConfidence: 0.8, parserResult: failedParser, safety: safetyWithDisposition('allow') });

    assert.equal(factorScore(clean, 'parser-quality'), 1);
    assert.equal(factorScore(recovered, 'parser-quality'), 0.75);
    assert(recovered.bySuggestion[0]!.score <= 0.79);
    assert.equal(failed.bySuggestion[0]!.score, 0);
  });

  it('scores provenance completeness without provider brand preference', () => {
    const openai = scoreAiSuggestions({ suggestions: [suggestion({ provenance: { ...suggestion().provenance, provider: 'openai' } })], deterministicConfidence: 0.8, parserResult: parsed(), safety: safetyWithDisposition('allow') });
    const ollama = scoreAiSuggestions({ suggestions: [suggestion({ provenance: { ...suggestion().provenance, provider: 'ollama' } })], deterministicConfidence: 0.8, parserResult: parsed(), safety: safetyWithDisposition('allow') });
    const missingModel = scoreAiSuggestions({ suggestions: [suggestion({ provenance: { ...suggestion().provenance, model: undefined } })], deterministicConfidence: 0.8, parserResult: parsed(), safety: safetyWithDisposition('allow') });

    assert.equal(factorScore(openai, 'provenance'), factorScore(ollama, 'provenance'));
    assert(factorScore(missingModel, 'provenance') < factorScore(openai, 'provenance'));
    assert(missingModel.bySuggestion[0]!.score <= 0.79);
    assert.equal(JSON.stringify(missingModel).includes('secret'), false);
  });

  it('chooses the most restrictive cap and forces conflicting suggestions to zero', () => {
    const report = scoreAiSuggestions({
      suggestions: [suggestion({ groundingStatus: 'unverified', provenance: { ...suggestion().provenance, model: undefined } })],
      deterministicConfidence: 0.8,
      parserResult: parsed(),
      safety: safetyWithDisposition('require-review'),
    });
    const conflicting = scoreAiSuggestions({
      suggestions: [suggestion({ groundingStatus: 'conflicting' })],
      deterministicConfidence: 0.8,
      parserResult: parsed(),
      safety: safetyWithDisposition('allow'),
    });

    assert.equal(report.bySuggestion[0]!.score <= 0.49, true);
    assert(report.bySuggestion[0]!.appliedCaps.length >= 3);
    assert.equal(conflicting.bySuggestion[0]!.score, 0);
    assert.equal(conflicting.bySuggestion[0]!.label, 'zero');
  });
});

describe('AI confidence aggregate report and enrichment migration', () => {
  it('reports aggregate counts and keeps deterministic confidence separate', () => {
    const { parserResult, safety, result } = enriched();
    const report = scoreAiConfidence({ enrichedResult: result, parserResult, safety });
    const average = Math.round((report.bySuggestion.reduce((sum, item) => sum + item.score, 0) / report.bySuggestion.length) * 100) / 100;

    assert.equal(report.summary.totalSuggestions, result.aiSuggestions.length);
    assert.equal(report.summary.scoredSuggestions, result.aiSuggestions.length);
    assert.equal(report.summary.averageScore, average);
    assert.equal(report.deterministicConfidence, result.deterministic.analysis.confidence);
    assert.equal(report.separationStatement.includes('separately from deterministic'), true);
    assert.equal(Object.values(report.summary.countsByLabel).reduce((sum, count) => sum + count, 0), result.aiSuggestions.length);
  });

  it('updates enrichment suggestion confidence from final confidence engine without accepting suggestions', () => {
    const { result } = enriched();

    assert(result.confidenceReport !== undefined);
    assert.deepEqual(
      result.aiSuggestions.map((item) => item.confidence),
      result.confidenceReport.bySuggestion.map((item) => item.score)
    );
    assert.equal(result.aiSuggestions.some((item) => item.status === 'accepted'), false);
  });

  it('returns new immutable suggestions when applying confidence directly', () => {
    const input = suggestion();
    const output = applyAiConfidenceToSuggestions({
      suggestions: [input],
      deterministicConfidence: 0.8,
      parserResult: parsed(),
      safety: safetyWithDisposition('allow'),
    });

    assert.notEqual(output[0], input);
    assert.equal(input.confidence, 0);
    assert(output[0]!.confidence > 0);
    assert(Object.isFrozen(output));
    assert(Object.isFrozen(output[0]));
  });
});
