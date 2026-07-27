import { ArchitecturePrinciple } from './types.js';
import { deepFreeze } from '../../deep-freeze.js';

export const principles = deepFreeze<ArchitecturePrinciple[]>([
  {
    id: 'solid',
    name: 'SOLID',
    description:
      'A set of five design principles that make software designs more understandable, flexible, and maintainable.',
    purpose:
      'Improve maintainability and reduce the risk of regressions when changing code.',
    advantages: [
      'Easier to test and refactor',
      'Clear responsibilities',
      'Reduces coupling',
    ],
    disadvantages: [
      'Can introduce more abstractions',
      'May be overkill for simple scripts',
    ],
    whenToUse: [
      'Object-oriented systems',
      'Codebases with multiple maintainers',
      'Long-lived applications',
    ],
    whenNotToUse: [
      'Throwaway prototypes',
      'Very small scripts with no expected change',
    ],
    examples: [
      'Single Responsibility Principle: one reason to change per class',
      'Dependency Inversion: depend on abstractions',
    ],
    references: ['Robert C. Martin, Agile Software Development'],
  },
  {
    id: 'dry',
    name: 'DRY',
    description: 'Every piece of knowledge must have a single, unambiguous representation.',
    purpose: 'Reduce duplication and maintenance cost.',
    advantages: [
      'Fewer places to update',
      'Lower defect rate',
      'Consistent behavior',
    ],
    disadvantages: [
      'Over-abstraction can create indirection',
      'Premature generalization',
    ],
    whenToUse: [
      'Business rules duplicated across modules',
      'Shared logic in multiple services',
    ],
    whenNotToUse: [
      'When duplication is cheaper than coupling',
      'Different bounded contexts evolving independently',
    ],
    examples: [
      'Extract shared validation into a reusable module',
      'Centralize configuration constants',
    ],
    references: ['The Pragmatic Programmer'],
  },
  {
    id: 'kiss',
    name: 'KISS',
    description: 'Keep designs simple and straightforward.',
    purpose: 'Minimize complexity to reduce bugs and improve comprehension.',
    advantages: [
      'Faster onboarding',
      'Easier debugging',
      'Lower cognitive load',
    ],
    disadvantages: [
      'Can oversimplify when requirements are genuinely complex',
    ],
    whenToUse: [
      'Always as a default stance',
      'When the cost of complexity outweighs the benefit',
    ],
    whenNotToUse: [
      'When the domain itself requires sophisticated models',
    ],
    examples: [
      'Prefer plain functions over complex inheritance hierarchies',
      'Avoid unnecessary frameworks',
    ],
    references: ['U.S. Navy design principle'],
  },
  {
    id: 'yagni',
    name: 'YAGNI',
    description: 'You Aren’t Gonna Need It. Do not add functionality until it is needed.',
    purpose: 'Avoid waste and over-engineering.',
    advantages: [
      'Less code to maintain',
      'Faster delivery',
      'Focus on real requirements',
    ],
    disadvantages: [
      'May delay foundational work that is genuinely needed later',
    ],
    whenToUse: [
      'Incremental development',
      'Uncertain requirements',
    ],
    whenNotToUse: [
      'When non-functional requirements are known upfront',
      'When architectural boundaries are hard to add later',
    ],
    examples: [
      'Skip multi-tenant support until a second tenant is committed',
      'Do not add a plugin system before any plugins are planned',
    ],
    references: ['Extreme Programming'],
  },
  {
    id: 'separation-of-concerns',
    name: 'Separation of Concerns',
    description: 'Divide a system into distinct sections, each addressing a separate concern.',
    purpose: 'Reduce complexity and improve maintainability.',
    advantages: [
      'Clear module boundaries',
      'Independent evolution',
      'Easier testing',
    ],
    disadvantages: [
      'Can increase the number of modules',
      'May introduce integration overhead',
    ],
    whenToUse: [
      'All but the smallest systems',
      'When responsibilities can be clearly separated',
    ],
    whenNotToUse: [
      'When separation creates artificial boundaries',
    ],
    examples: [
      'Separate UI, business logic, and persistence',
      'Use middleware layers for cross-cutting concerns',
    ],
    references: ['Edsger W. Dijkstra'],
  },
  {
    id: 'high-cohesion',
    name: 'High Cohesion',
    description: 'Keep related functionality together within a module.',
    purpose: 'Make modules focused and easier to understand.',
    advantages: [
      'Easier changes',
      'Clearer intent',
      'Better encapsulation',
    ],
    disadvantages: [
      'Overly cohesive modules can become too large',
    ],
    whenToUse: [
      'When grouping responsibilities by domain',
      'In modular monoliths and microservices',
    ],
    whenNotToUse: [
      'When artificial grouping forces unrelated logic together',
    ],
    examples: [
      'Order module owns order validation, pricing, and persistence',
    ],
    references: ['Structured Design, Yourdon and Constantine'],
  },
  {
    id: 'low-coupling',
    name: 'Low Coupling',
    description: 'Minimize dependencies between modules.',
    purpose: 'Reduce ripple effects from changes.',
    advantages: [
      'Easier replacement of modules',
      'Fewer unexpected side effects',
      'Better testability',
    ],
    disadvantages: [
      'Can increase the number of interfaces',
      'May add runtime indirection',
    ],
    whenToUse: [
      'Large systems',
      'Teams working in parallel',
      'Systems expecting frequent change',
    ],
    whenNotToUse: [
      'When decoupling adds more cost than benefit',
    ],
    examples: [
      'Use ports and adapters instead of direct database calls',
    ],
    references: ['Structured Design, Yourdon and Constantine'],
  },
  {
    id: 'composition-over-inheritance',
    name: 'Composition over Inheritance',
    description: 'Favor assembling behavior from smaller parts rather than inheriting it.',
    purpose: 'Increase flexibility and reduce fragile base classes.',
    advantages: [
      'Flexible behavior combinations',
      'Avoids deep hierarchies',
      'Easier unit testing',
    ],
    disadvantages: [
      'Can scatter logic across many small objects',
    ],
    whenToUse: [
      'When behavior varies independently',
      'When hierarchies become complex',
    ],
    whenNotToUse: [
      'When a clear is-a relationship exists',
    ],
    examples: [
      'PaymentProcessor composed of FraudChecker and ReceiptSender',
    ],
    references: ['Design Patterns, GoF'],
  },
  {
    id: 'dependency-inversion',
    name: 'Dependency Inversion',
    description: 'Depend on abstractions, not concrete implementations.',
    purpose: 'Make systems easier to test, swap, and evolve.',
    advantages: [
      'Pluggable implementations',
      'Easier mocking in tests',
      'Reduced coupling to frameworks',
    ],
    disadvantages: [
      'More interfaces to maintain',
      'Can obscure runtime flow',
    ],
    whenToUse: [
      'When integrating external services',
      'When implementations are expected to change',
    ],
    whenNotToUse: [
      'When the abstraction adds no value over a concrete dependency',
    ],
    examples: [
      'Repository interface backed by SQL or in-memory storage',
    ],
    references: ['SOLID principles'],
  },
]);
