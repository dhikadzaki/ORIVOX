import { DesignPattern } from './types.js';
import { deepFreeze } from '../../deep-freeze.js';

export const patterns = deepFreeze<DesignPattern[]>([
  {
    id: 'factory',
    name: 'Factory',
    category: 'creational',
    description: 'Creates objects without exposing the exact class to the client.',
    intent: 'Encapsulate object creation logic.',
    applicability: [
      'When the creation process is complex',
      'When object types depend on configuration or runtime state',
    ],
    consequences: [
      'Decouples client from concrete classes',
      'Can increase the number of classes',
    ],
    examples: [
      'LoggerFactory creates file or console loggers',
      'PaymentProviderFactory returns Stripe or PayPal adapter',
    ],
  },
  {
    id: 'builder',
    name: 'Builder',
    category: 'creational',
    description: 'Constructs complex objects step by step.',
    intent: 'Separate the construction of a complex object from its representation.',
    applicability: [
      'Many optional parameters',
      'Step-by-step construction required',
    ],
    consequences: [
      'Readable construction code',
      'More boilerplate than constructors',
    ],
    examples: [
      'HttpRequestBuilder sets headers, body, and method',
      'Test data builder for domain objects',
    ],
  },
  {
    id: 'observer',
    name: 'Observer',
    category: 'behavioral',
    description: 'Notifies dependent objects when a subject changes.',
    intent: 'Define a one-to-many dependency for automatic updates.',
    applicability: [
      'Event-driven UI updates',
      'Pub/sub systems',
    ],
    consequences: [
      'Loose coupling between publisher and subscribers',
      'Can be hard to trace event chains',
    ],
    examples: [
      'EventEmitter in Node.js',
      'Domain event handlers in DDD',
    ],
  },
  {
    id: 'strategy',
    name: 'Strategy',
    category: 'behavioral',
    description: 'Encapsulates interchangeable algorithms.',
    intent: 'Make a family of algorithms interchangeable.',
    applicability: [
      'Multiple ways to perform an operation',
      'Avoiding large conditional blocks',
    ],
    consequences: [
      'Easy to add new algorithms',
      'Client must choose the strategy',
    ],
    examples: [
      'Pricing strategy: discount, premium, standard',
      'Sorting strategy selector',
    ],
  },
  {
    id: 'decorator',
    name: 'Decorator',
    category: 'structural',
    description: 'Adds responsibilities to objects dynamically.',
    intent: 'Extend behavior without subclassing.',
    applicability: [
      'Layering cross-cutting concerns',
      'Composing behaviors at runtime',
    ],
    consequences: [
      'Flexible composition',
      'Many small objects can complicate debugging',
    ],
    examples: [
      'HTTP middleware stack',
      'Caching decorator for a repository',
    ],
  },
  {
    id: 'facade',
    name: 'Facade',
    category: 'structural',
    description: 'Provides a simplified interface to a complex subsystem.',
    intent: 'Reduce complexity for common use cases.',
    applicability: [
      'Simplifying library APIs',
      'Hiding legacy subsystem complexity',
    ],
    consequences: [
      'Easier client code',
      'Facade can become a large class if overused',
    ],
    examples: [
      'OrderService facade over inventory, payment, and shipping',
    ],
  },
  {
    id: 'mediator',
    name: 'Mediator',
    category: 'behavioral',
    description: 'Centralizes communication between components.',
    intent: 'Reduce direct dependencies between colleagues.',
    applicability: [
      'Many-to-many communication',
      'Workflow orchestration',
    ],
    consequences: [
      'Reduces coupling',
      'Mediator can become complex',
    ],
    examples: [
      'Chat room coordinating users',
      'Saga orchestrator in distributed systems',
    ],
  },
  {
    id: 'command',
    name: 'Command',
    category: 'behavioral',
    description: 'Encapsulates a request as an object.',
    intent: 'Parameterize clients with queues, logs, or undoable operations.',
    applicability: [
      'Undo/redo functionality',
      'Job queues and task scheduling',
    ],
    consequences: [
      'Decouples invoker from receiver',
      'Can create many small command classes',
    ],
    examples: [
      'Task queue commands in background workers',
      'Editor undo stack',
    ],
  },
  {
    id: 'state',
    name: 'State',
    category: 'behavioral',
    description: 'Changes object behavior based on internal state.',
    intent: 'Allow an object to alter behavior when its state changes.',
    applicability: [
      'Finite state machines',
      'Order lifecycle states',
    ],
    consequences: [
      'Eliminates large switch statements',
      'More classes to manage',
    ],
    examples: [
      'Order state machine: pending, paid, shipped, cancelled',
    ],
  },
  {
    id: 'adapter',
    name: 'Adapter',
    category: 'structural',
    description: 'Allows incompatible interfaces to work together.',
    intent: 'Convert one interface to another.',
    applicability: [
      'Integrating third-party libraries',
      'Modernizing legacy systems',
    ],
    consequences: [
      'Isolates compatibility code',
      'Can add indirection',
    ],
    examples: [
      'Adapter from legacy payment SDK to internal PaymentGateway',
    ],
  },
  {
    id: 'proxy',
    name: 'Proxy',
    category: 'structural',
    description: 'Provides a surrogate or placeholder for another object.',
    intent: 'Control access, add caching, or defer expensive operations.',
    applicability: [
      'Lazy loading',
      'Access control',
      'Remote objects',
    ],
    consequences: [
      'Transparent control',
      'Can add latency or complexity',
    ],
    examples: [
      'Virtual proxy for image loading',
      'Protection proxy for authorization',
    ],
  },
  {
    id: 'composite',
    name: 'Composite',
    category: 'structural',
    description: 'Composes objects into tree structures to represent part-whole hierarchies.',
    intent: 'Treat individual objects and compositions uniformly.',
    applicability: [
      'Tree structures',
      'Recursive menus or documents',
    ],
    consequences: [
      'Simplifies tree manipulation',
      'Can make type safety harder',
    ],
    examples: [
      'UI component tree',
      'File system directories and files',
    ],
  },
  {
    id: 'bridge',
    name: 'Bridge',
    category: 'structural',
    description: 'Separates an abstraction from its implementation.',
    intent: 'Vary abstraction and implementation independently.',
    applicability: [
      'Multiple platforms or renderers',
      'Avoiding class explosion from inheritance',
    ],
    consequences: [
      'Reduces coupling between layers',
      'More design effort upfront',
    ],
    examples: [
      'Drawing API abstraction across Windows and Linux renderers',
    ],
  },
  {
    id: 'singleton',
    name: 'Singleton',
    category: 'creational',
    description: 'Ensures a class has only one instance.',
    intent: 'Restrict object creation to one instance.',
    applicability: [
      'Global configuration caches',
      'Resource managers',
    ],
    consequences: [
      'Controlled access',
      'Hidden global state and testing challenges',
    ],
    examples: [
      'Database connection pool manager',
    ],
  },
  {
    id: 'repository',
    name: 'Repository',
    category: 'behavioral',
    description: 'Mediates between domain and data mapping layers.',
    intent: 'Provide a collection-like interface for domain objects.',
    applicability: [
      'Domain-Driven Design',
      'Persistence abstraction',
    ],
    consequences: [
      'Decouples domain from storage technology',
      'Adds an abstraction layer',
    ],
    examples: [
      'OrderRepository with SQL or in-memory implementation',
    ],
  },
]);
