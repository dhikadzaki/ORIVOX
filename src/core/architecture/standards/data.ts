import { ArchitectureStandard } from './types.js';
import { deepFreeze } from '../../deep-freeze.js';

export const standards = deepFreeze<ArchitectureStandard[]>([
  {
    id: 'c4-model',
    name: 'C4 Model',
    description:
      'A hierarchical approach to visualizing software architecture: Context, Containers, Components, Code.',
    purpose:
      'Communicate architecture at different levels of abstraction to different audiences.',
    scope: 'Architecture documentation and communication.',
    references: ['c4model.com'],
  },
  {
    id: 'adr',
    name: 'Architecture Decision Record',
    description:
      'A lightweight document that captures an important architectural decision, its context, and consequences.',
    purpose:
      'Preserve rationale behind architecture decisions for future maintainers.',
    scope: 'Decision governance in software projects.',
    references: ['ADR GitHub organization'],
  },
  {
    id: 'arc42',
    name: 'Arc42',
    description:
      'A template for documenting and communicating software and system architectures.',
    purpose:
      'Provide a standardized structure for architecture documentation.',
    scope: 'Architecture documentation in German and international projects.',
    references: ['arc42.org'],
  },
  {
    id: 'openapi',
    name: 'OpenAPI',
    description:
      'A specification language for HTTP APIs.',
    purpose:
      'Define API contracts, generate documentation, and validate requests.',
    scope: 'RESTful and HTTP API design.',
    references: ['OpenAPI Initiative'],
  },
  {
    id: 'rest',
    name: 'REST',
    description:
      'An architectural style for networked hypermedia applications using stateless, resource-oriented interactions.',
    purpose:
      'Create scalable, cacheable, and uniform interfaces over HTTP.',
    scope: 'Web APIs and resource-oriented systems.',
    references: ['Roy Fielding, 2000'],
  },
  {
    id: 'owasp-asvs',
    name: 'OWASP ASVS',
    description:
      'Application Security Verification Standard from OWASP.',
    purpose:
      'Provide a baseline for web application security requirements.',
    scope: 'Security verification and testing.',
    references: ['OWASP'],
  },
  {
    id: 'owasp-top-10',
    name: 'OWASP Top 10',
    description:
      'A regularly updated list of the most critical web application security risks.',
    purpose: 'Raise awareness and prioritize security controls.',
    scope: 'Web application security.',
    references: ['OWASP'],
  },
  {
    id: 'iso-25010',
    name: 'ISO/IEC 25010',
    description:
      'International standard for software product quality and system quality.',
    purpose: 'Define a common quality model for evaluation.',
    scope: 'Software quality assessment and requirements.',
    references: ['ISO/IEC 25010'],
  },
  {
    id: 'rfc',
    name: 'RFC',
    description:
      'Request for Comments documents define Internet standards, protocols, and best practices.',
    purpose: 'Create a stable, reviewed specification process.',
    scope: 'Internet and network protocol design.',
    references: ['IETF'],
  },
]);
