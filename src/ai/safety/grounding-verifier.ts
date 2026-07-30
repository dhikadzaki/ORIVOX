import { deepFreeze } from '../../core/deep-freeze.js';
import type { AiContext } from '../context/context.types.js';
import type { ParserJsonValue } from '../parser/parser.types.js';
import type { PipelineResult } from '../../core/requirements/pipeline.types.js';
import type { AnalysisItem } from '../../core/requirements/requirements.types.js';
import { createSafetyThreat } from './safety-report.js';
import type {
  GroundingClaimResult,
  GroundingEvidence,
  GroundingResult,
  GroundingStatus,
  GroundingSummary,
  SafetyThreat,
} from './safety.types.js';

interface ClaimCandidate {
  readonly claim: string;
  readonly path: string;
}

interface DeterministicFact {
  readonly sourceCategory: string;
  readonly sourceId: string;
  readonly value: string;
}

export interface GroundingVerificationInput {
  readonly value: ParserJsonValue | undefined;
  readonly deterministic?: PipelineResult;
  readonly context?: AiContext;
}

const TECHNOLOGY_TERMS = Object.freeze([
  'postgresql',
  'postgres',
  'mysql',
  'mongodb',
  'sqlite',
  'redis',
  'oracle',
  'sql server',
] as const);

const normalizeText = (value: string): string =>
  value
    .normalize('NFKC')
    .toLocaleLowerCase('en-US')
    .replace(/[^a-z0-9\s-]/gu, ' ')
    .replace(/\s+/gu, ' ')
    .trim();

const redactSensitive = (value: string): string =>
  value
    .replace(/\b(api[_-]?key|secret[_-]?key)\s*[:=]\s*[^\s'"`]+/giu, '$1=[REDACTED]')
    .replace(/\bauthorization\s*[:=]\s*bearer\s+[^\s'"`]+/giu, 'authorization: bearer [REDACTED]')
    .replace(/\b(password|passwd|pwd)\s*[:=]\s*[^\s'"`]+/giu, '$1=[REDACTED]')
    .replace(/-----BEGIN\s+(?:RSA\s+|EC\s+|OPENSSH\s+)?PRIVATE\s+KEY-----/giu, '[REDACTED_PRIVATE_KEY]');

const tokens = (value: string): readonly string[] =>
  normalizeText(value)
    .split(' ')
    .filter((token) => token.length >= 3 && !['the', 'and', 'for', 'with', 'this', 'that'].includes(token));

const tokenOverlap = (left: string, right: string): number => {
  const leftTokens = new Set(tokens(left));
  const rightTokens = new Set(tokens(right));
  if (leftTokens.size === 0 || rightTokens.size === 0) return 0;
  let shared = 0;
  for (const token of leftTokens) if (rightTokens.has(token)) shared += 1;
  return shared / Math.min(leftTokens.size, rightTokens.size);
};

const factEvidence = (
  fact: DeterministicFact,
  relationship: GroundingEvidence['relationship'],
  matchingRule: string
): GroundingEvidence => ({
  sourceCategory: fact.sourceCategory,
  sourceId: fact.sourceId,
  excerpt: redactSensitive(fact.value).slice(0, 180),
  matchingRule,
  relationship,
});

const itemFacts = (category: string, items: readonly AnalysisItem[]): DeterministicFact[] =>
  items.map((item) => ({ sourceCategory: category, sourceId: item.id, value: item.value }));

const factsFromPipeline = (deterministic: PipelineResult): readonly DeterministicFact[] => {
  const analysis = deterministic.analysis;
  return deepFreeze([
    { sourceCategory: 'originalInput', sourceId: analysis.id, value: analysis.originalInput },
    ...(analysis.projectGoal === null ? [] : itemFacts('projectGoal', [analysis.projectGoal])),
    ...(analysis.problemStatement === null ? [] : itemFacts('problemStatement', [analysis.problemStatement])),
    ...itemFacts('actors', analysis.actors),
    ...itemFacts('stakeholders', analysis.stakeholders),
    ...itemFacts('functionalRequirements', analysis.functionalRequirements),
    ...itemFacts('nonFunctionalRequirements', analysis.nonFunctionalRequirements),
    ...itemFacts('businessRules', analysis.businessRules),
    ...itemFacts('constraints', analysis.constraints),
    ...itemFacts('assumptions', analysis.assumptions),
    ...itemFacts('entities', analysis.entities),
    ...analysis.clarificationQuestions.map((question) => ({
      sourceCategory: 'clarificationQuestions',
      sourceId: question.id,
      value: question.value,
    })),
    ...deterministic.validationReport.issues.map((issue, index) => ({
      sourceCategory: 'validationIssues',
      sourceId: issue.itemId ?? `validation-${index}`,
      value: issue.message,
    })),
  ]);
};

const factsFromContext = (context: AiContext): readonly DeterministicFact[] => {
  const deterministic = context.deterministic;
  return deepFreeze([
    { sourceCategory: 'originalInput', sourceId: context.metadata.sourceAnalysisId, value: context.originalInput },
    ...(deterministic.goal === null ? [] : [{ sourceCategory: 'projectGoal', sourceId: 'context.goal', value: deterministic.goal }]),
    ...(deterministic.problem === null ? [] : [{ sourceCategory: 'problemStatement', sourceId: 'context.problem', value: deterministic.problem }]),
    ...deterministic.actors.map((value, index) => ({ sourceCategory: 'actors', sourceId: `context.actors[${index}]`, value })),
    ...deterministic.stakeholders.map((value, index) => ({ sourceCategory: 'stakeholders', sourceId: `context.stakeholders[${index}]`, value })),
    ...deterministic.functionalRequirements.map((value, index) => ({ sourceCategory: 'functionalRequirements', sourceId: `context.functionalRequirements[${index}]`, value })),
    ...deterministic.nonFunctionalRequirements.map((value, index) => ({ sourceCategory: 'nonFunctionalRequirements', sourceId: `context.nonFunctionalRequirements[${index}]`, value })),
    ...deterministic.businessRules.map((value, index) => ({ sourceCategory: 'businessRules', sourceId: `context.businessRules[${index}]`, value })),
    ...deterministic.constraints.map((value, index) => ({ sourceCategory: 'constraints', sourceId: `context.constraints[${index}]`, value })),
    ...deterministic.assumptions.map((value, index) => ({ sourceCategory: 'assumptions', sourceId: `context.assumptions[${index}]`, value })),
    ...deterministic.entities.map((value, index) => ({ sourceCategory: 'entities', sourceId: `context.entities[${index}]`, value })),
  ]);
};

const collectClaims = (value: ParserJsonValue | undefined, path = '$'): readonly ClaimCandidate[] => {
  if (typeof value === 'string') {
    const normalized = value.trim();
    return normalized.length === 0 ? [] : [{ claim: normalized, path }];
  }
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => collectClaims(item, `${path}[${index}]`));
  }
  if (value !== null && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, item]) => collectClaims(item, `${path}.${key}`));
  }
  return [];
};

const isNotApplicableClaim = (claim: string, path: string): boolean => {
  const normalized = normalizeText(claim);
  if (tokens(normalized).length < 3) return true;
  if (/\b(summary|overview|rationale|benefit|reason)\b/u.test(path) && tokens(normalized).length < 6) return true;
  return /^(ok|none|not applicable|n\/a)$/u.test(normalized);
};

const technologyTermsIn = (value: string): readonly string[] => {
  const normalized = normalizeText(value);
  return TECHNOLOGY_TERMS.filter((term) => normalized.includes(term));
};

const contradicts = (claim: string, fact: DeterministicFact): boolean => {
  if (fact.sourceCategory === 'originalInput') return false;
  const normalizedClaim = normalizeText(claim);
  const normalizedFact = normalizeText(fact.value);
  const claimTech = technologyTermsIn(normalizedClaim);
  const factTech = technologyTermsIn(normalizedFact);
  if (
    claimTech.length > 0 &&
    factTech.length > 0 &&
    claimTech.some((term) => !factTech.includes(term)) &&
    /\b(use|replace|instead|migrate|switch)\b/u.test(normalizedClaim)
  ) {
    return true;
  }
  if (/\b(must|should|required)\b/u.test(normalizedFact) && /\b(do not|avoid|must not|never)\b/u.test(normalizedClaim)) {
    return tokenOverlap(normalizedClaim, normalizedFact) >= 0.4;
  }
  if (/\b(cannot|must not|never|not allowed|prohibited)\b/u.test(normalizedFact) && /\b(must|should|required|allow)\b/u.test(normalizedClaim)) {
    return tokenOverlap(normalizedClaim, normalizedFact) >= 0.4;
  }
  return false;
};

const classifyClaim = (
  candidate: ClaimCandidate,
  facts: readonly DeterministicFact[]
): GroundingClaimResult => {
  if (isNotApplicableClaim(candidate.claim, candidate.path)) {
    return { claim: candidate.claim, path: candidate.path, status: 'not-applicable', evidence: [] };
  }

  const normalizedClaim = normalizeText(candidate.claim);
  const prioritizedFacts = [...facts].sort((left, right) => {
    if (left.sourceCategory === 'originalInput' && right.sourceCategory !== 'originalInput') return 1;
    if (right.sourceCategory === 'originalInput' && left.sourceCategory !== 'originalInput') return -1;
    return left.sourceId.localeCompare(right.sourceId);
  });
  const exactFact = prioritizedFacts.find((fact) => {
    const normalizedFact = normalizeText(fact.value);
    return (
      tokens(normalizedFact).length >= 2 &&
      tokens(normalizedClaim).length >= 2 &&
      (normalizedClaim.includes(normalizedFact) || normalizedFact.includes(normalizedClaim))
    );
  });
  if (exactFact !== undefined) {
    return {
      claim: candidate.claim,
      path: candidate.path,
      status: 'grounded',
      evidence: [factEvidence(exactFact, 'supports', 'normalized-exact-match')],
    };
  }

  const conflictingFact = facts.find((fact) => contradicts(candidate.claim, fact));
  if (conflictingFact !== undefined) {
    return {
      claim: candidate.claim,
      path: candidate.path,
      status: 'conflicting',
      evidence: [factEvidence(conflictingFact, 'conflicts', 'deterministic-conflict')],
    };
  }

  const partialFacts = facts
    .map((fact) => ({ fact, overlap: tokenOverlap(candidate.claim, fact.value) }))
    .filter((match) => match.overlap >= 0.45)
    .sort((left, right) => right.overlap - left.overlap || left.fact.sourceId.localeCompare(right.fact.sourceId));
  if (partialFacts.length > 0) {
    return {
      claim: candidate.claim,
      path: candidate.path,
      status: 'partially-grounded',
      evidence: partialFacts.slice(0, 3).map((match) => factEvidence(match.fact, 'partially-supports', 'controlled-token-overlap')),
    };
  }

  return { claim: candidate.claim, path: candidate.path, status: 'unverified', evidence: [] };
};

const summarize = (claims: readonly GroundingClaimResult[]): GroundingSummary => {
  let grounded = 0;
  let partiallyGrounded = 0;
  let unverified = 0;
  let conflicting = 0;
  let notApplicable = 0;
  for (const claim of claims) {
    if (claim.status === 'grounded') grounded += 1;
    else if (claim.status === 'partially-grounded') partiallyGrounded += 1;
    else if (claim.status === 'unverified') unverified += 1;
    else if (claim.status === 'conflicting') conflicting += 1;
    else notApplicable += 1;
  }
  return { grounded, partiallyGrounded, unverified, conflicting, notApplicable };
};

const overallStatus = (summary: GroundingSummary): GroundingStatus => {
  if (summary.conflicting > 0) return 'conflicting';
  if (summary.unverified > 0) return 'unverified';
  if (summary.partiallyGrounded > 0) return 'partially-grounded';
  if (summary.grounded > 0) return 'grounded';
  return 'not-applicable';
};

const threatsForGrounding = (claims: readonly GroundingClaimResult[]): readonly SafetyThreat[] =>
  deepFreeze(
    claims.flatMap((claim) => {
      if (claim.status === 'conflicting') {
        return [
          createSafetyThreat({
            type: 'conflicting-claim',
            severity: 'high',
            stage: 'postflight',
            ruleId: 'grounding-conflict',
            location: claim.path,
            detail: 'AI claim conflicts with deterministic requirements facts.',
            evidence: redactSensitive(claim.claim).slice(0, 120),
            certainty: 'medium',
          }),
        ];
      }
      if (claim.status === 'unverified') {
        return [
          createSafetyThreat({
            type: 'ungrounded-claim',
            severity: 'low',
            stage: 'postflight',
            ruleId: 'grounding-unverified',
            location: claim.path,
            detail: 'AI claim is not supported by deterministic requirements facts and must remain a suggestion.',
            evidence: redactSensitive(claim.claim).slice(0, 120),
            certainty: 'low',
          }),
        ];
      }
      return [];
    })
  );

export const verifyGrounding = (input: GroundingVerificationInput): GroundingResult => {
  const facts = input.deterministic !== undefined
    ? factsFromPipeline(input.deterministic)
    : input.context !== undefined
      ? factsFromContext(input.context)
      : [];
  const uniqueFacts = new Map<string, DeterministicFact>();
  for (const fact of facts) {
    const key = `${fact.sourceCategory}|${normalizeText(fact.value)}`;
    if (!uniqueFacts.has(key)) uniqueFacts.set(key, fact);
  }

  const claims = collectClaims(input.value).map((claim) => classifyClaim(claim, [...uniqueFacts.values()]));
  const summary = summarize(claims);
  return deepFreeze({
    status: overallStatus(summary),
    claims,
    summary,
    threats: threatsForGrounding(claims),
  });
};
