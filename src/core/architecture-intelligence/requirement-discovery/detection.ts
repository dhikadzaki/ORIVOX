import type { RequirementCandidate, DetectionIssue, RequirementRelation } from './types.js';
import { createDetectionIssue, createRequirementRelation } from './types.js';

export interface DetectionContext {
  candidates: readonly RequirementCandidate[];
  existingRelations: readonly RequirementRelation[];
}

export interface DetectionResult {
  issues: readonly DetectionIssue[];
  relations: readonly RequirementRelation[];
}

const computeTextSimilarity = (a: string, b: string): number => {
  const normalize = (s: string): string => s.toLowerCase().replace(/[^a-z0-9\s]/gu, '').trim();
  const na = normalize(a);
  const nb = normalize(b);
  if (na === nb) return 1.0;
  if (na.length === 0 || nb.length === 0) return 0;
  const wordsA = new Set(na.split(/\s+/u));
  const wordsB = new Set(nb.split(/\s+/u));
  if (wordsA.size === 0 || wordsB.size === 0) return 0;
  let intersection = 0;
  for (const word of wordsA) {
    if (wordsB.has(word)) intersection++;
  }
  const union = wordsA.size + wordsB.size - intersection;
  return union > 0 ? intersection / union : 0;
};

export const detectDuplicates = (
  candidate: RequirementCandidate,
  context: DetectionContext,
): DetectionResult => {
  const issues: DetectionIssue[] = [];
  const relations: RequirementRelation[] = [];
  const existingCandidates = context.candidates.filter(c => c.candidateId !== candidate.candidateId && c.status !== 'rejected' && c.status !== 'superseded');

  for (const existing of existingCandidates) {
    const similarity = computeTextSimilarity(candidate.title + ' ' + candidate.description, existing.title + ' ' + existing.description);
    if (similarity >= 0.85) {
      issues.push(createDetectionIssue(
        'duplicate',
        `Candidate "${candidate.title}" is highly similar (${(similarity * 100).toFixed(0)}%) to existing "${existing.title}"`,
        { relatedCandidateId: existing.candidateId, confidence: similarity, evidence: `Text similarity: ${similarity}` },
      ));
      relations.push(createRequirementRelation('duplicates', existing.candidateId, `Similarity: ${(similarity * 100).toFixed(0)}%`));
    } else if (similarity >= 0.6) {
      relations.push(createRequirementRelation('refines', existing.candidateId, `Partial similarity: ${(similarity * 100).toFixed(0)}%`));
    }
  }

  return { issues: Object.freeze(issues), relations: Object.freeze(relations) };
};

export const detectContradictions = (
  candidate: RequirementCandidate,
  context: DetectionContext,
): DetectionResult => {
  const issues: DetectionIssue[] = [];
  const relations: RequirementRelation[] = [];
  const existingCandidates = context.candidates.filter(c => c.candidateId !== candidate.candidateId && c.status !== 'rejected' && c.status !== 'superseded');

  const negationPatterns = /(?:not|never|no|without|except|excluding|must not|should not|cannot)\s/iu;
  const candidateHasNegation = negationPatterns.test(candidate.description);

  for (const existing of existingCandidates) {
    const existingHasNegation = negationPatterns.test(existing.description);
    const topicOverlap = computeTextSimilarity(candidate.title, existing.title) > 0.5;

    if (topicOverlap && candidateHasNegation !== existingHasNegation) {
      issues.push(createDetectionIssue(
        'contradiction',
        `"${candidate.title}" may contradict "${existing.title}" (one restricts what the other allows)`,
        { relatedCandidateId: existing.candidateId, confidence: 0.4, evidence: 'Negation polarity mismatch with topic overlap' },
      ));
      relations.push(createRequirementRelation('contradicts', existing.candidateId, 'Potential logical contradiction'));
    }
  }

  return { issues: Object.freeze(issues), relations: Object.freeze(relations) };
};

export const detectAmbiguity = (candidate: RequirementCandidate): DetectionResult => {
  const issues: DetectionIssue[] = [];
  const relations: RequirementRelation[] = [];

  const vagueTerms = [
    /\b(some|several|many|few|a lot|various)\b/iu,
    /\b(good|bad|nice|better|worse|easy|hard|fast|slow|efficient|effective)\b/iu,
    /\b(appropriate|adequate|sufficient|reasonable|acceptable|proper)\b/iu,
    /\b(typically|usually|normally|generally|often|sometimes)\b/iu,
    /\b(as needed|as required|as appropriate|if necessary)\b/iu,
  ];

  for (const pattern of vagueTerms) {
    const match = candidate.description.match(pattern);
    if (match) {
      issues.push(createDetectionIssue(
        'ambiguity',
        `Vague term "${match[0]}" found in requirement description`,
        { confidence: 0.6, evidence: `Matched pattern: ${pattern.source}` },
      ));
    }
  }

  if (candidate.description.length < 20) {
    issues.push(createDetectionIssue(
      'ambiguity',
      'Requirement description is too short to be unambiguous',
      { confidence: 0.7, evidence: `Description length: ${candidate.description.length} chars` },
    ));
  }

  return { issues: Object.freeze(issues), relations: Object.freeze(relations) };
};

export const detectMissingDetail = (candidate: RequirementCandidate): DetectionResult => {
  const issues: DetectionIssue[] = [];
  const relations: RequirementRelation[] = [];

  if (!candidate.description || candidate.description.trim().length === 0) {
    issues.push(createDetectionIssue(
      'missing_detail',
      'Requirement has no description',
      { confidence: 1.0, evidence: 'Empty description field' },
    ));
  }

  if (!candidate.title || candidate.title.trim().length === 0) {
    issues.push(createDetectionIssue(
      'missing_detail',
      'Requirement has no title',
      { confidence: 1.0, evidence: 'Empty title field' },
    ));
  }

  const measurablePatterns = /\b(\d+|percent|milliseconds|seconds|minutes|hours|days|tps|rps|qps|concurrent|users|requests|gb|mb|kb)\b/iu;
  if (candidate.type === 'NON_FUNCTIONAL' || candidate.type === 'TECHNICAL') {
    const hasMeasurement = measurablePatterns.test(candidate.description);
    if (!hasMeasurement) {
      issues.push(createDetectionIssue(
        'missing_detail',
        `Non-functional requirement "${candidate.title}" lacks measurable criteria`,
        { confidence: 0.5, evidence: 'No numeric or quantitative terms found' },
      ));
    }
  }

  return { issues: Object.freeze(issues), relations: Object.freeze(relations) };
};

export const runAllDetections = (
  candidate: RequirementCandidate,
  context: DetectionContext,
): DetectionResult => {
  const allIssues: DetectionIssue[] = [];
  const allRelations: RequirementRelation[] = [];

  const duplicates = detectDuplicates(candidate, context);
  allIssues.push(...duplicates.issues);
  allRelations.push(...duplicates.relations);

  const contradictions = detectContradictions(candidate, context);
  allIssues.push(...contradictions.issues);
  allRelations.push(...contradictions.relations);

  const ambiguity = detectAmbiguity(candidate);
  allIssues.push(...ambiguity.issues);

  const missing = detectMissingDetail(candidate);
  allIssues.push(...missing.issues);

  return {
    issues: Object.freeze(allIssues),
    relations: Object.freeze(allRelations),
  };
};
