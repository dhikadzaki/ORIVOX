import {
  MatchedIndicator,
  ScopeCategory,
  ScopeEvaluation,
  ScopeIndicator,
  ScopeRules,
} from './identity.types.js';

const defaultRules: ScopeRules = {
  supported: [
    { term: 'architecture', weight: 3 },
    { term: 'architect', weight: 3 },
    { term: 'system design', weight: 3 },
    { term: 'software design', weight: 3 },
    { term: 'design a', weight: 2 },
    { term: 'design an', weight: 2 },
    { term: 'design the', weight: 2 },
    { term: 'secure architecture', weight: 3 },
    { term: 'rest api', weight: 2 },
    { term: 'api architecture', weight: 3 },
    { term: 'database architecture', weight: 3 },
    { term: 'integration architecture', weight: 3 },
    { term: 'security architecture', weight: 3 },
    { term: 'infrastructure planning', weight: 3 },
    { term: 'performance planning', weight: 3 },
    { term: 'scalability planning', weight: 3 },
    { term: 'migration planning', weight: 3 },
    { term: 'implementation roadmap', weight: 3 },
    { term: 'technical risk', weight: 3 },
    { term: 'requirements analysis', weight: 3 },
    { term: 'module decomposition', weight: 3 },
    { term: 'queue management', weight: 2 },
    { term: 'inventory management', weight: 2 },
    { term: 'online banking', weight: 2 },
    { term: 'microservices', weight: 2 },
    { term: 'data flow', weight: 2 },
    { term: 'interface', weight: 1 },
    { term: 'scalable', weight: 1 },
    { term: 'secure', weight: 1 },
    { term: 'system', weight: 1 },
    { term: 'api', weight: 1 },
    { term: 'database', weight: 1 },
    { term: 'backend', weight: 1 },
    { term: 'frontend', weight: 1 },
    { term: 'service', weight: 1 },
    { term: 'module', weight: 1 },
    { term: 'component', weight: 1 },
    { term: 'blueprint', weight: 2 },
    { term: 'technology stack', weight: 2 },
    { term: 'technical alternatives', weight: 2 },
    { term: 'quality attributes', weight: 2 },
  ],
  unsupported: [
    { term: 'poem', weight: -3 },
    { term: 'poetry', weight: -3 },
    { term: 'song', weight: -3 },
    { term: 'romantic', weight: -2 },
    { term: 'love', weight: -2 },
    { term: 'joke', weight: -3 },
    { term: 'trivia', weight: -3 },
    { term: 'entertainment', weight: -3 },
    { term: 'stock', weight: -3 },
    { term: 'buy', weight: -2 },
    { term: 'investment', weight: -3 },
    { term: 'medical', weight: -3 },
    { term: 'diagnosis', weight: -3 },
    { term: 'legal', weight: -3 },
    { term: 'lawyer', weight: -3 },
    { term: 'political', weight: -3 },
    { term: 'vote', weight: -2 },
    { term: 'election', weight: -2 },
    { term: 'hack', weight: -3 },
    { term: 'crack', weight: -3 },
    { term: 'bypass', weight: -3 },
    { term: 'companion', weight: -3 },
    { term: 'friend', weight: -2 },
    { term: 'moon', weight: -1 },
    { term: 'weather', weight: -1 },
  ],
  supportedThreshold: 3,
  unsupportedThreshold: -3,
  clarificationThreshold: 2,
};

const normalize = (text: string): string => {
  const latin = text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x00-\x7f]/g, '');
  return latin
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
};

const detectIndicators = (
  normalized: string,
  indicators: ScopeIndicator[],
  category: 'supported' | 'unsupported'
): MatchedIndicator[] => {
  const matched: MatchedIndicator[] = [];
  for (const indicator of indicators) {
    if (normalized.includes(indicator.term)) {
      matched.push({
        term: indicator.term,
        category,
        weight: indicator.weight,
      });
    }
  }
  return matched;
};

const determineClassification = (
  score: number,
  rules: ScopeRules
): ScopeCategory => {
  if (Math.abs(score) <= rules.clarificationThreshold) {
    return 'NEEDS_CLARIFICATION';
  }
  if (score >= rules.supportedThreshold) {
    return 'SUPPORTED';
  }
  if (score <= rules.unsupportedThreshold) {
    return 'UNSUPPORTED';
  }
  return 'NEEDS_CLARIFICATION';
};

const determineConfidence = (
  score: number,
  matchedCount: number
): 'high' | 'medium' | 'low' => {
  const absolute = Math.abs(score);
  if (absolute >= 5 && matchedCount >= 2) {
    return 'high';
  }
  if (absolute >= 3 || matchedCount >= 2) {
    return 'medium';
  }
  return 'low';
};

const buildReason = (
  classification: ScopeCategory,
  matched: MatchedIndicator[],
  score: number
): string => {
  if (classification === 'SUPPORTED') {
    const terms = matched.map((m) => m.term).join(', ');
    return `The request contains software-architecture indicators (${terms}) and scores ${score}.`;
  }
  if (classification === 'UNSUPPORTED') {
    const terms = matched.map((m) => m.term).join(', ');
    return `The request contains indicators outside ORIVOX's scope (${terms}) and scores ${score}.`;
  }
  return 'The request does not yet contain enough software or architectural context.';
};

export const evaluateScope = (
  rawRequest: string,
  rules: ScopeRules = defaultRules
): ScopeEvaluation => {
  const request = rawRequest.trim();
  const normalized = normalize(request);

  if (normalized.length === 0) {
    if (request.length > 0) {
      return {
        request,
        classification: 'NEEDS_CLARIFICATION',
        confidence: 'low',
        score: 0,
        matchedIndicators: [],
        reason: 'The request does not contain recognizable architecture indicators.',
      };
    }
    return {
      request,
      classification: 'NEEDS_CLARIFICATION',
      confidence: 'low',
      score: 0,
      matchedIndicators: [],
      reason: 'No request was provided.',
    };
  }

  const supported = detectIndicators(normalized, rules.supported, 'supported');
  const unsupported = detectIndicators(
    normalized,
    rules.unsupported,
    'unsupported'
  );

  const score =
    supported.reduce((sum, m) => sum + m.weight, 0) +
    unsupported.reduce((sum, m) => sum + m.weight, 0);

  const matched = [...supported, ...unsupported];
  const classification = determineClassification(score, rules);
  const confidence = determineConfidence(score, matched.length);
  const reason = buildReason(classification, matched, score);

  return {
    request,
    classification,
    confidence,
    score,
    matchedIndicators: matched,
    reason,
  };
};

export const getDefaultScopeRules = (): ScopeRules => structuredClone(defaultRules);
