import { Technology } from './types.js';
import { deepFreeze } from '../../deep-freeze.js';

export const technologies = deepFreeze<Technology[]>([
  {
    id: 'nodejs',
    name: 'Node.js',
    category: 'runtime',
    description:
      'JavaScript runtime built on Chrome V8, enabling event-driven, non-blocking I/O.',
    strengths: [
      'Large ecosystem',
      'Fast I/O for web workloads',
      'Same language across stack',
    ],
    weaknesses: [
      'Single-threaded CPU-bound tasks can block',
      'Callback and async complexity at scale',
    ],
    useCases: [
      'Web servers and APIs',
      'Real-time applications',
      'Microservices',
    ],
    scalability: 'high',
    learningCurve: 'medium',
    operationalComplexity: 'low',
  },
  {
    id: 'dotnet',
    name: '.NET',
    category: 'runtime',
    description:
      'Cross-platform development framework from Microsoft for building web, cloud, and desktop applications.',
    strengths: [
      'Strong typing and performance',
      'Mature tooling',
      'Wide enterprise adoption',
    ],
    weaknesses: [
      'Windows legacy perception',
      'Heavier than some dynamic stacks',
    ],
    useCases: [
      'Enterprise web applications',
      'Cloud services',
      'Line-of-business systems',
    ],
    scalability: 'high',
    learningCurve: 'medium',
    operationalComplexity: 'medium',
  },
  {
    id: 'java',
    name: 'Java',
    category: 'language',
    description:
      'Mature, statically typed language with a strong ecosystem and runtime.',
    strengths: [
      'Mature ecosystem',
      'Strong concurrency libraries',
      'Large talent pool',
    ],
    weaknesses: [
      'Verbose syntax',
      'Heavy memory footprint',
    ],
    useCases: [
      'Enterprise systems',
      'Large-scale web backends',
      'Android applications',
    ],
    scalability: 'high',
    learningCurve: 'medium',
    operationalComplexity: 'medium',
  },
  {
    id: 'go',
    name: 'Go',
    category: 'language',
    description:
      'Statically typed language from Google designed for simplicity and concurrency.',
    strengths: [
      'Fast compile times',
      'Excellent concurrency primitives',
      'Single binary deployment',
    ],
    weaknesses: [
      'Less expressive than some languages',
      'Verbose error handling',
    ],
    useCases: [
      'Cloud-native services',
      'Command-line tools',
      'High-throughput network services',
    ],
    scalability: 'high',
    learningCurve: 'low',
    operationalComplexity: 'low',
  },
  {
    id: 'rust',
    name: 'Rust',
    category: 'language',
    description:
      'Systems language with memory safety without a garbage collector.',
    strengths: [
      'Memory safety and performance',
      'Strong type system',
      'Fearless concurrency',
    ],
    weaknesses: [
      'Steep learning curve',
      'Slower compile times',
    ],
    useCases: [
      'Systems programming',
      'High-performance services',
      'Embedded and WebAssembly',
    ],
    scalability: 'high',
    learningCurve: 'high',
    operationalComplexity: 'medium',
  },
  {
    id: 'python',
    name: 'Python',
    category: 'language',
    description:
      'Interpreted language known for readability and broad libraries.',
    strengths: [
      'Easy to learn',
      'Huge ecosystem',
      'Strong in data science',
    ],
    weaknesses: [
      'Slower runtime performance',
      'Global interpreter lock limits parallelism',
    ],
    useCases: [
      'Data processing',
      'Automation and scripting',
      'Prototyping',
    ],
    scalability: 'medium',
    learningCurve: 'low',
    operationalComplexity: 'low',
  },
  {
    id: 'postgresql',
    name: 'PostgreSQL',
    category: 'database',
    description:
      'Open-source relational database with strong standards compliance and extensibility.',
    strengths: [
      'ACID compliance',
      'Rich data types and extensions',
      'Strong community',
    ],
    weaknesses: [
      'Vertical scaling limits',
      'Operational expertise required at scale',
    ],
    useCases: [
      'Transactional systems',
      'Relational data',
      'Geospatial applications',
    ],
    scalability: 'high',
    learningCurve: 'medium',
    operationalComplexity: 'medium',
  },
  {
    id: 'mysql',
    name: 'MySQL',
    category: 'database',
    description:
      'Widely used open-source relational database.',
    strengths: [
      'Easy to start',
      'Large hosting support',
      'Good read performance',
    ],
    weaknesses: [
      'Fewer advanced features than PostgreSQL',
      'Scaling writes can be complex',
    ],
    useCases: [
      'Web applications',
      'Content management systems',
      'Read-heavy workloads',
    ],
    scalability: 'medium',
    learningCurve: 'low',
    operationalComplexity: 'low',
  },
  {
    id: 'mongodb',
    name: 'MongoDB',
    category: 'database',
    description:
      'Document-oriented NoSQL database.',
    strengths: [
      'Flexible schema',
      'Horizontal scaling',
      'Fast writes for document shapes',
    ],
    weaknesses: [
      'Weaker transactional guarantees',
      'Schema flexibility can lead to inconsistency',
    ],
    useCases: [
      'Rapid prototyping',
      'Content catalogs',
      'Event stores',
    ],
    scalability: 'high',
    learningCurve: 'low',
    operationalComplexity: 'medium',
  },
  {
    id: 'redis',
    name: 'Redis',
    category: 'cache',
    description:
      'In-memory data store used as cache, message broker, and database.',
    strengths: [
      'Extremely fast reads',
      'Simple data structures',
      'Pub/sub support',
    ],
    weaknesses: [
      'Memory constraints',
      'Durability trade-offs',
    ],
    useCases: [
      'Caching',
      'Session stores',
      'Real-time leaderboards',
    ],
    scalability: 'high',
    learningCurve: 'low',
    operationalComplexity: 'low',
  },
  {
    id: 'kafka',
    name: 'Kafka',
    category: 'messaging',
    description:
      'Distributed event streaming platform.',
    strengths: [
      'High throughput',
      'Durable event log',
      'Horizontal scaling',
    ],
    weaknesses: [
      'Operational complexity',
      'Requires ZooKeeper or KRaft expertise',
    ],
    useCases: [
      'Event streaming',
      'Log aggregation',
      'Real-time pipelines',
    ],
    scalability: 'high',
    learningCurve: 'high',
    operationalComplexity: 'high',
  },
  {
    id: 'rabbitmq',
    name: 'RabbitMQ',
    category: 'messaging',
    description:
      'Message broker supporting queues, pub/sub, and routing.',
    strengths: [
      'Flexible routing',
      'Easy to operate',
      'Mature ecosystem',
    ],
    weaknesses: [
      'Lower throughput than Kafka',
      'Clustering can be complex',
    ],
    useCases: [
      'Task queues',
      'Reliable messaging',
      'Work distribution',
    ],
    scalability: 'medium',
    learningCurve: 'medium',
    operationalComplexity: 'medium',
  },
  {
    id: 'docker',
    name: 'Docker',
    category: 'container',
    description:
      'Platform for developing, shipping, and running applications in containers.',
    strengths: [
      'Consistent environments',
      'Fast startup',
      'Large ecosystem',
    ],
    weaknesses: [
      'Image security requires care',
      'Not a full orchestration solution',
    ],
    useCases: [
      'Application packaging',
      'Local development',
      'CI/CD pipelines',
    ],
    scalability: 'high',
    learningCurve: 'low',
    operationalComplexity: 'low',
  },
  {
    id: 'kubernetes',
    name: 'Kubernetes',
    category: 'orchestration',
    description:
      'Container orchestration platform for automating deployment and scaling.',
    strengths: [
      'Powerful scheduling and scaling',
      'Self-healing',
      'Vendor neutral',
    ],
    weaknesses: [
      'High operational complexity',
      'Steep learning curve',
    ],
    useCases: [
      'Microservices orchestration',
      'Cloud-native deployments',
      'Large-scale systems',
    ],
    scalability: 'high',
    learningCurve: 'high',
    operationalComplexity: 'high',
  },
  {
    id: 'nginx',
    name: 'Nginx',
    category: 'proxy',
    description:
      'Web server, reverse proxy, and load balancer.',
    strengths: [
      'High performance',
      'Low resource usage',
      'Flexible configuration',
    ],
    weaknesses: [
      'Complex configuration for advanced features',
      'Not a full API gateway',
    ],
    useCases: [
      'Reverse proxy',
      'Static content serving',
      'Load balancing',
    ],
    scalability: 'high',
    learningCurve: 'medium',
    operationalComplexity: 'low',
  },
]);
