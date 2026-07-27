import { QualityAttribute } from './types.js';
import { deepFreeze } from '../../deep-freeze.js';

export const qualityAttributes = deepFreeze<QualityAttribute[]>([
  {
    id: 'performance',
    name: 'Performance',
    definition: 'How quickly the system responds to user actions under load.',
    measurement: 'Latency, throughput, resource utilization.',
    tradeoffs: [
      'Optimizing for latency can increase cost and complexity',
      'Caching improves reads but adds staleness',
    ],
    recommendations: [
      'Measure under realistic load',
      'Optimize critical paths first',
      'Use caching and indexing where appropriate',
    ],
  },
  {
    id: 'reliability',
    name: 'Reliability',
    definition: 'Ability to operate correctly under defined conditions for a defined time.',
    measurement: 'Mean time between failures, error rates, recovery time.',
    tradeoffs: [
      'More redundancy increases cost and complexity',
      'Retry logic can amplify failures',
    ],
    recommendations: [
      'Design for graceful degradation',
      'Use circuit breakers and bulkheads',
      'Test failure scenarios explicitly',
    ],
  },
  {
    id: 'availability',
    name: 'Availability',
    definition: 'Proportion of time the system is operational and accessible.',
    measurement: 'Uptime percentage, SLA compliance, incident frequency.',
    tradeoffs: [
      'High availability requires redundancy and failover',
      'Maintenance windows reduce availability',
    ],
    recommendations: [
      'Define availability targets per component',
      'Automate recovery where safe',
      'Accept lower availability for non-critical features',
    ],
  },
  {
    id: 'maintainability',
    name: 'Maintainability',
    definition: 'Ease of modifying the system to correct faults, improve performance, or adapt.',
    measurement: 'Code complexity, test coverage, change lead time.',
    tradeoffs: [
      'Abstractions improve maintainability but add indirection',
      'Strict consistency can slow changes',
    ],
    recommendations: [
      'Keep modules cohesive and loosely coupled',
      'Invest in automated tests',
      'Document architectural decisions',
    ],
  },
  {
    id: 'security',
    name: 'Security',
    definition: 'Protection against unauthorized access, use, disclosure, disruption, or destruction.',
    measurement: 'Vulnerability counts, audit coverage, incident response time.',
    tradeoffs: [
      'Strong security can reduce usability',
      'Defense in depth increases complexity',
    ],
    recommendations: [
      'Apply least privilege',
      'Validate all inputs',
      'Use established security standards and libraries',
    ],
  },
  {
    id: 'scalability',
    name: 'Scalability',
    definition: 'Ability to handle growing workloads by adding resources.',
    measurement: 'Throughput per resource unit, horizontal scaling limit.',
    tradeoffs: [
      'Horizontal scaling adds operational complexity',
      'Stateful systems are harder to scale',
    ],
    recommendations: [
      'Prefer stateless components where possible',
      'Identify bottlenecks before scaling',
      'Scale only what needs to scale',
    ],
  },
  {
    id: 'portability',
    name: 'Portability',
    definition: 'Ease of moving the system across environments, platforms, or providers.',
    measurement: 'Deployment time to new environment, vendor-specific dependencies.',
    tradeoffs: [
      'Portability can limit use of managed services',
      'Abstractions add indirection',
    ],
    recommendations: [
      'Encapsulate external dependencies behind ports',
      'Use containerization',
      'Keep configuration environment-specific',
    ],
  },
  {
    id: 'usability',
    name: 'Usability',
    definition: 'Ease with which users can achieve their goals with the system.',
    measurement: 'Task completion rate, error rate, user satisfaction.',
    tradeoffs: [
      'More features can reduce usability',
      'Customization increases complexity',
    ],
    recommendations: [
      'Design for the primary use cases first',
      'Validate with user feedback',
      'Keep interfaces consistent and predictable',
    ],
  },
  {
    id: 'compatibility',
    name: 'Compatibility',
    definition: 'Ability to coexist and interact with other systems.',
    measurement: 'API contract adherence, integration test pass rate.',
    tradeoffs: [
      'Backwards compatibility constrains change',
      'Standards can reduce flexibility',
    ],
    recommendations: [
      'Define and version public contracts',
      'Use standard protocols and formats',
      'Test integrations continuously',
    ],
  },
]);
