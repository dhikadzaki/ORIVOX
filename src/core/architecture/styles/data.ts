import { ArchitectureStyle } from './types.js';
import { deepFreeze } from '../../deep-freeze.js';

export const styles = deepFreeze<ArchitectureStyle[]>([
  {
    id: 'layered',
    name: 'Layered Architecture',
    overview: 'Organizes the system into horizontal layers such as UI, business, and data.',
    description:
      'Each layer has a specific responsibility and depends only on the layer below it.',
    benefits: [
      'Simple to understand',
      'Clear separation of concerns',
      'Easy to test in isolation',
    ],
    tradeoffs: [
      'Changes can cross many layers',
      'Can lead to tight coupling between layers',
    ],
    complexity: 'low',
    maintainability: 'medium',
    scalability: 'low',
    typicalUseCases: [
      'Enterprise applications',
      'CRUD systems',
      'Small to medium teams',
    ],
    recommendedTeamSize: 'small',
    deploymentCharacteristics: [
      'Single deployable unit',
      'Traditional server hosting',
    ],
  },
  {
    id: 'clean',
    name: 'Clean Architecture',
    overview: 'Dependency direction points inward toward domain entities.',
    description:
      'Business rules live at the center; frameworks, UI, and databases are external details.',
    benefits: [
      'Domain independent of frameworks',
      'Highly testable',
      'Long-term maintainability',
    ],
    tradeoffs: [
      'Steeper learning curve',
      'More boilerplate for simple projects',
    ],
    complexity: 'medium',
    maintainability: 'high',
    scalability: 'medium',
    typicalUseCases: [
      'Long-lived systems',
      'Systems with changing frameworks',
      'Domain-driven designs',
    ],
    recommendedTeamSize: 'medium',
    deploymentCharacteristics: [
      'Can be deployed as a monolith or modular monolith',
      'Clear boundaries facilitate migration',
    ],
  },
  {
    id: 'hexagonal',
    name: 'Hexagonal Architecture',
    overview: 'Ports and adapters isolate the application core from external actors.',
    description:
      'The core exposes ports; adapters connect to databases, UIs, and third-party services.',
    benefits: [
      'Strong testability',
      'Easy to swap external systems',
      'Clear inbound and outbound boundaries',
    ],
    tradeoffs: [
      'Requires discipline',
      'More interfaces than naive designs',
    ],
    complexity: 'medium',
    maintainability: 'high',
    scalability: 'medium',
    typicalUseCases: [
      'Systems with multiple integrations',
      'Applications needing portable business logic',
    ],
    recommendedTeamSize: 'medium',
    deploymentCharacteristics: [
      'Core deployable with pluggable adapters',
      'Supports multiple frontends',
    ],
  },
  {
    id: 'onion',
    name: 'Onion Architecture',
    overview: 'Dependencies flow inward toward the domain model.',
    description:
      'Wraps the domain model in application services, infrastructure, and tests.',
    benefits: [
      'Domain remains pure',
      'Clear layering',
      'Testable by design',
    ],
    tradeoffs: [
      'Can be verbose',
      'Team must understand layering rules',
    ],
    complexity: 'medium',
    maintainability: 'high',
    scalability: 'medium',
    typicalUseCases: [
      'Domain-driven systems',
      'Applications with complex business logic',
    ],
    recommendedTeamSize: 'medium',
    deploymentCharacteristics: [
      'Monolith or modular monolith',
      'Easy to extract services later',
    ],
  },
  {
    id: 'mvc',
    name: 'MVC',
    overview: 'Separates Model, View, and Controller.',
    description:
      'Models hold data and logic, Views render data, Controllers handle input.',
    benefits: [
      'Easy to understand',
      'Separates UI concerns',
    ],
    tradeoffs: [
      'Controllers can become bloated',
      'Less explicit than Clean Architecture',
    ],
    complexity: 'low',
    maintainability: 'medium',
    scalability: 'low',
    typicalUseCases: [
      'Web frameworks',
      'UI applications',
    ],
    recommendedTeamSize: 'small',
    deploymentCharacteristics: [
      'Single deployable',
      'Framework-dependent',
    ],
  },
  {
    id: 'mvvm',
    name: 'MVVM',
    overview: 'Separates View, ViewModel, and Model.',
    description:
      'ViewModel transforms model data into view-friendly state and handles commands.',
    benefits: [
      'Good for data binding',
      'View logic is testable',
    ],
    tradeoffs: [
      'ViewModel can accumulate too much logic',
      'Data binding complexity',
    ],
    complexity: 'medium',
    maintainability: 'medium',
    scalability: 'medium',
    typicalUseCases: [
      'Desktop and mobile UI',
      'Complex forms and wizards',
    ],
    recommendedTeamSize: 'small',
    deploymentCharacteristics: [
      'Client-side deployment',
      'Often bundled with frontend framework',
    ],
  },
  {
    id: 'modular-monolith',
    name: 'Modular Monolith',
    overview: 'A single deployable with clearly separated internal modules.',
    description:
      'Modules own their data and business logic but share a single runtime.',
    benefits: [
      'Simpler deployment than microservices',
      'Strong module boundaries',
      'Easier to refactor into services later',
    ],
    tradeoffs: [
      'Shared runtime can still create coupling',
      'Requires disciplined module boundaries',
    ],
    complexity: 'medium',
    maintainability: 'high',
    scalability: 'medium',
    typicalUseCases: [
      'Teams planning to scale gradually',
      'Systems with clear subdomains',
      'Single deployment targets',
    ],
    recommendedTeamSize: 'small',
    deploymentCharacteristics: [
      'Single deployable',
      'Modules communicate in-process',
    ],
  },
  {
    id: 'microservices',
    name: 'Microservices',
    overview: 'System composed of independently deployable services.',
    description:
      'Each service owns a bounded context and communicates over the network.',
    benefits: [
      'Independent deployment',
      'Technology diversity per service',
      'Scalability per component',
    ],
    tradeoffs: [
      'Distributed systems complexity',
      'Operational overhead',
      'Network latency and failures',
    ],
    complexity: 'high',
    maintainability: 'medium',
    scalability: 'high',
    typicalUseCases: [
      'Large organizations',
      'Multiple independent teams',
      'High-scale systems',
    ],
    recommendedTeamSize: 'large',
    deploymentCharacteristics: [
      'Independent service deployments',
      'Requires orchestration, monitoring, and service discovery',
    ],
  },
  {
    id: 'event-driven',
    name: 'Event-Driven Architecture',
    overview: 'Components communicate and react through events.',
    description:
      'Producers emit events; consumers subscribe and act asynchronously.',
    benefits: [
      'Loose coupling',
      'Scalable asynchronous processing',
      'Good for audit and replay',
    ],
    tradeoffs: [
      'Eventual consistency',
      'Harder to trace flows',
      'Message ordering challenges',
    ],
    complexity: 'high',
    maintainability: 'medium',
    scalability: 'high',
    typicalUseCases: [
      'High-throughput pipelines',
      'Event sourcing',
      'Integrating heterogeneous systems',
    ],
    recommendedTeamSize: 'medium',
    deploymentCharacteristics: [
      'Event brokers and consumers deployed separately',
      'Natural fit with containers and serverless',
    ],
  },
  {
    id: 'cqrs',
    name: 'CQRS',
    overview: 'Separates read and write models.',
    description:
      'Commands modify state; queries return optimized projections.',
    benefits: [
      'Optimized read models',
      'Scalable read and write sides independently',
    ],
    tradeoffs: [
      'Eventual consistency between models',
      'Increased complexity',
    ],
    complexity: 'high',
    maintainability: 'medium',
    scalability: 'high',
    typicalUseCases: [
      'High-read systems',
      'Complex domains with different access patterns',
    ],
    recommendedTeamSize: 'medium',
    deploymentCharacteristics: [
      'Often paired with event sourcing',
      'Requires projection infrastructure',
    ],
  },
  {
    id: 'pipe-and-filter',
    name: 'Pipe and Filter',
    overview: 'Data flows through a sequence of independent processing steps.',
    description:
      'Each filter performs a transformation and passes output to the next pipe.',
    benefits: [
      'Easy to understand and compose',
      'Good for data processing',
    ],
    tradeoffs: [
      'Not ideal for interactive systems',
      'Data format coupling between filters',
    ],
    complexity: 'low',
    maintainability: 'medium',
    scalability: 'medium',
    typicalUseCases: [
      'Compilers',
      'ETL pipelines',
      'Image processing',
    ],
    recommendedTeamSize: 'small',
    deploymentCharacteristics: [
      'Batch or stream processing',
      'Filters can scale horizontally',
    ],
  },
  {
    id: 'microkernel',
    name: 'Microkernel',
    overview: 'A minimal core with plug-in modules for features.',
    description:
      'Core handles fundamental operations; plug-ins extend capabilities.',
    benefits: [
      'Extensible without core changes',
      'Small, stable core',
    ],
    tradeoffs: [
      'Plug-in coordination can be complex',
      'Core design must be stable',
    ],
    complexity: 'medium',
    maintainability: 'medium',
    scalability: 'medium',
    typicalUseCases: [
      'IDEs',
      'Product platforms',
      'Browsers',
    ],
    recommendedTeamSize: 'medium',
    deploymentCharacteristics: [
      'Core and plugins can deploy independently',
      'Plugin versioning requires care',
    ],
  },
]);
