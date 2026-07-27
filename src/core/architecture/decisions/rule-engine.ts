import { ArchitectureConstraints } from '../validators/constraint-validator.js';
import { RuleEngine, RuleMatch } from './types.js';

type ConstraintPredicate = (
  constraints: ArchitectureConstraints
) => boolean;

interface Rule {
  id: string;
  description: string;
  recommendedStyleId: string;
  predicate: ConstraintPredicate;
  reason: string;
  score: number;
}

const rules: Rule[] = [
  {
    id: 'small-team-single-deployment',
    description: 'Small team, small domain, single deployment',
    recommendedStyleId: 'modular-monolith',
    predicate: (c) =>
      c.teamSize === 'small' &&
      c.domainComplexity === 'small' &&
      c.deploymentUnit === 'single',
    reason:
      'A small team with a small domain and a single deployment target benefits from a modular monolith.',
    score: 25,
  },
  {
    id: 'small-team-avoid-microservices',
    description: 'Small team should avoid microservices',
    recommendedStyleId: 'modular-monolith',
    predicate: (c) =>
      c.teamSize === 'small' &&
      (c.deploymentUnit === 'multiple' || c.domainBoundaries === 'clear'),
    reason:
      'Small teams usually lack the operational bandwidth for microservices.',
    score: 15,
  },
  {
    id: 'high-throughput-async',
    description: 'High throughput, asynchronous communication, loose coupling',
    recommendedStyleId: 'event-driven',
    predicate: (c) =>
      c.throughput === 'high' &&
      c.communicationStyle === 'async' &&
      c.coupling === 'loose',
    reason:
      'High throughput with async, loose coupling is a strong fit for event-driven architecture.',
    score: 30,
  },
  {
    id: 'large-team-clear-domains',
    description: 'Large team, clear domains, multiple deployments',
    recommendedStyleId: 'microservices',
    predicate: (c) =>
      c.teamSize === 'large' &&
      c.domainBoundaries === 'clear' &&
      c.deploymentUnit === 'multiple',
    reason:
      'Large teams with clear bounded contexts can deploy services independently.',
    score: 30,
  },
  {
    id: 'low-latency-sync',
    description: 'Low latency synchronous workloads',
    recommendedStyleId: 'layered',
    predicate: (c) =>
      c.latency === 'low' &&
      c.communicationStyle === 'sync' &&
      c.throughput !== 'high',
    reason:
      'Synchronous, low-latency workloads fit well with a straightforward layered or monolithic design.',
    score: 15,
  },
  {
    id: 'complex-domain-clean',
    description: 'Complex domain needing long-term maintainability',
    recommendedStyleId: 'clean',
    predicate: (c) =>
      c.domainComplexity === 'large' &&
      (c.teamSize === 'medium' || c.teamSize === 'large'),
    reason:
      'Complex domains with medium to large teams benefit from Clean Architecture.',
    score: 20,
  },
  {
    id: 'high-read-cqrs',
    description: 'High read scale with different read/write patterns',
    recommendedStyleId: 'cqrs',
    predicate: (c) =>
      c.throughput === 'high' &&
      c.communicationStyle === 'async',
    reason:
      'High read scale with asynchronous patterns can be served by CQRS.',
    score: 18,
  },
  {
    id: 'data-processing-pipeline',
    description: 'Sequential data transformation pipeline',
    recommendedStyleId: 'pipe-and-filter',
    predicate: (c) =>
      c.throughput === 'high' && c.deploymentUnit === 'single',
    reason:
      'High-throughput, single-deployment data processing fits pipe-and-filter.',
    score: 12,
  },
  {
    id: 'emerging-domain',
    description: 'Domain boundaries are not yet clear',
    recommendedStyleId: 'modular-monolith',
    predicate: (c) => c.domainBoundaries === 'emerging',
    reason:
      'Until boundaries are clear, a modular monolith keeps options open.',
    score: 15,
  },
];

export const createRuleEngine = (): RuleEngine => {
  return {
    evaluate: (constraints: ArchitectureConstraints): RuleMatch[] => {
      return rules
        .filter((rule) => rule.predicate(constraints))
        .map((rule) => ({
          ruleId: rule.id,
          description: rule.description,
          recommendedStyleId: rule.recommendedStyleId,
          score: rule.score,
          reason: rule.reason,
        }));
    },
    getRuleCount: (): number => rules.length,
  };
};
