# Domain Discovery

## Overview

The Domain Discovery module identifies and models the problem domain, including ubiquitous language, bounded contexts, domain events, and business capabilities. It helps architects understand the business domain and identify architectural boundaries.

## Core Concepts

### Domain Term

Represents a term in the ubiquitous language:

```typescript
interface DomainTerm {
  termId: string;
  projectId: string;
  term: string;
  definition: string;
  synonyms: string[];
  antonyms: string[];
  context: string;
  examples: string[];
  relatedTerms: string[]; // Term IDs
  source: TermSource;
  status: TermStatus;
  provenance: ProvenanceRecord;
  createdAt: string;
  updatedAt: string;
}

type TermSource = 
  | 'stakeholder'      // From interviews
  | 'documentation'    // From docs
  | 'code'             // From codebase
  | 'inferred';        // From analysis

type TermStatus = 
  | 'proposed'
  | 'validated'
  | 'deprecated'
  | 'conflicted';
```

### Ubiquitous Language

Shared language between business and technical teams:

```typescript
interface UbiquitousLanguage {
  languageId: string;
  projectId: string;
  boundedContextId?: string;
  terms: DomainTerm[];
  glossary: GlossaryEntry[];
  version: number;
  status: LanguageStatus;
  createdAt: string;
  updatedAt: string;
}

interface GlossaryEntry {
  term: string;
  definition: string;
  usage: string[];
  examples: string[];
  warnings: string[]; // Common misunderstandings
}

type LanguageStatus = 'draft' | 'validated' | 'evolving';
```

### Bounded Context

A boundary within which a particular domain model is defined and applicable:

```typescript
interface BoundedContext {
  contextId: string;
  projectId: string;
  name: string;
  description: string;
  type: ContextType;
  domain: string;
  entities: DomainEntity[];
  valueObjects: ValueObject[];
  domainEvents: DomainEvent[];
  services: DomainService[];
  language: UbiquitousLanguage;
  dependencies: ContextDependency[];
  status: ContextStatus;
  createdAt: string;
  updatedAt: string;
}

type ContextType = 
  | 'core'             // Core business domain
  | 'supporting'       // Supporting domain
  | 'generic';         // Generic domain (can be bought)

type ContextStatus = 
  | 'identified'
  | 'analyzed'
  | 'designed'
  | 'implemented';

interface ContextDependency {
  targetContextId: string;
  relationshipType: ContextRelationship;
  description: string;
  protocol: IntegrationProtocol;
}

type ContextRelationship = 
  | 'partnership'
  | 'customer_supplier'
  | 'conformist'
  | 'anticorruption_layer'
  | 'open_host_service'
  | 'published_language';

type IntegrationProtocol = 
  | 'rest_api'
  | 'event_driven'
  | 'shared_database'
  | 'file_exchange'
  | 'rpc';
```

### Domain Event

Something that happened in the domain:

```typescript
interface DomainEvent {
  eventId: string;
  contextId: string;
  name: string;
  description: string;
  payload: EventPayload;
  triggers: string[]; // Command IDs
  subscribers: string[]; // Handler IDs
  frequency: EventFrequency;
  importance: EventImportance;
  createdAt: string;
}

interface EventPayload {
  fields: EventField[];
  example: Record<string, unknown>;
}

interface EventField {
  name: string;
  type: string;
  description: string;
  required: boolean;
}

type EventFrequency = 'high' | 'medium' | 'low' | 'rare';
type EventImportance = 'critical' | 'high' | 'medium' | 'low';
```

**Example**:
```typescript
const event: DomainEvent = {
  name: 'OrderPlaced',
  description: 'Customer has placed an order',
  payload: {
    fields: [
      { name: 'orderId', type: 'string', description: 'Unique order ID', required: true },
      { name: 'customerId', type: 'string', description: 'Customer ID', required: true },
      { name: 'totalAmount', type: 'number', description: 'Order total', required: true },
      { name: 'items', type: 'OrderItem[]', description: 'Order items', required: true }
    ],
    example: {
      orderId: 'ord_123',
      customerId: 'cust_456',
      totalAmount: 99.99,
      items: [{ productId: 'prod_789', quantity: 2 }]
    }
  },
  triggers: ['PlaceOrder'],
  subscribers: ['InventoryService', 'PaymentService', 'NotificationService'],
  frequency: 'high',
  importance: 'critical'
};
```

### Business Capability

What the business does (not how):

```typescript
interface BusinessCapability {
  capabilityId: string;
  projectId: string;
  name: string;
  description: string;
  level: CapabilityLevel;
  parentCapabilityId?: string;
  strategicImportance: 'critical' | 'important' | 'supporting';
  currentMaturity: MaturityLevel;
  targetMaturity: MaturityLevel;
  boundedContexts: string[]; // Context IDs
  createdAt: string;
  updatedAt: string;
}

type CapabilityLevel = 1 | 2 | 3 | 4; // Strategic to operational
type MaturityLevel = 'initial' | 'developing' | 'defined' | 'managed' | 'optimized';
```

**Capability Map Example**:
```
E-Commerce (Level 1)
├── Product Management (Level 2)
│   ├── Catalog Management (Level 3)
│   ├── Pricing (Level 3)
│   └── Inventory (Level 3)
├── Order Management (Level 2)
│   ├── Order Processing (Level 3)
│   ├── Payment Processing (Level 3)
│   └── Fulfillment (Level 3)
└── Customer Management (Level 2)
    ├── Account Management (Level 3)
    ├── Customer Service (Level 3)
    └── Marketing (Level 3)
```

## Discovery Patterns

### Language Inconsistency Detection

Identifies conflicting definitions of terms:

```typescript
interface LanguageInconsistency {
  inconsistencyId: string;
  term: string;
  definitions: ConflictingDefinition[];
  severity: 'high' | 'medium' | 'low';
  resolution: string;
}

interface ConflictingDefinition {
  contextId: string;
  definition: string;
  source: string;
}
```

**Example**:
```typescript
const inconsistency: LanguageInconsistency = {
  term: 'Customer',
  definitions: [
    {
      contextId: 'sales',
      definition: 'Person who purchases products',
      source: 'Sales team interview'
    },
    {
      contextId: 'support',
      definition: 'Person with active support ticket',
      source: 'Support team interview'
    }
  ],
  severity: 'high',
  resolution: 'Clarify that Customer in Sales context means purchaser, while in Support context means ticket holder'
};
```

### Context Boundary Detection

Suggests bounded context boundaries:

```typescript
interface ContextBoundarySuggestion {
  suggestionId: string;
  entities: string[];
  suggestedContext: string;
  confidence: number;
  reasoning: string;
  alternative?: string;
}
```

**Detection Rules**:
- Entities with high cohesion → Same context
- Entities with different lifecycles → Different contexts
- Terms with conflicting definitions → Different contexts
- Different stakeholder groups → Different contexts

## Service Layer

### Domain Discovery Service

```typescript
interface DomainDiscoveryService {
  // Term management
  createTerm(input: DomainTermInput): Promise<Result<DomainTerm>>;
  updateTerm(term: DomainTerm): Promise<Result<DomainTerm>>;
  findTermById(termId: string): Promise<Result<DomainTerm>>;
  listTermsByProject(projectId: string): Promise<Result<DomainTerm[]>>;
  searchTerms(projectId: string, query: string): Promise<Result<DomainTerm[]>>;
  
  // Bounded context management
  createContext(input: BoundedContextInput): Promise<Result<BoundedContext>>;
  updateContext(context: BoundedContext): Promise<Result<BoundedContext>>;
  findContextById(contextId: string): Promise<Result<BoundedContext>>;
  listContextsByProject(projectId: string): Promise<Result<BoundedContext[]>>;
  
  // Domain event management
  createEvent(input: DomainEventInput): Promise<Result<DomainEvent>>;
  updateEvent(event: DomainEvent): Promise<Result<DomainEvent>>;
  findEventById(eventId: string): Promise<Result<DomainEvent>>;
  listEventsByContext(contextId: string): Promise<Result<DomainEvent[]>>;
  
  // Business capability management
  createCapability(input: BusinessCapabilityInput): Promise<Result<BusinessCapability>>;
  updateCapability(capability: BusinessCapability): Promise<Result<BusinessCapability>>;
  listCapabilitiesByProject(projectId: string): Promise<Result<BusinessCapability[]>>;
  buildCapabilityMap(projectId: string): Promise<Result<CapabilityMap>>;
  
  // Discovery
  detectLanguageInconsistencies(projectId: string): Promise<Result<LanguageInconsistency[]>>;
  suggestContextBoundaries(projectId: string): Promise<Result<ContextBoundarySuggestion[]>>;
  identifyDomainEvents(projectId: string): Promise<Result<DomainEvent[]>>;
  analyzeDomain(projectId: string): Promise<Result<DomainAnalysis>>;
}
```

### Domain Analysis

```typescript
interface DomainAnalysis {
  projectId: string;
  timestamp: string;
  complexity: DomainComplexity;
  boundedContexts: ContextAnalysis[];
  languageMaturity: LanguageMaturity;
  recommendations: string[];
}

interface DomainComplexity {
  overall: 'low' | 'medium' | 'high' | 'very_high';
  factors: ComplexityFactor[];
}

interface ComplexityFactor {
  factor: string;
  impact: 'high' | 'medium' | 'low';
  description: string;
}

interface ContextAnalysis {
  contextId: string;
  name: string;
  type: ContextType;
  entityCount: number;
  eventCount: number;
  dependencyCount: number;
  complexity: 'low' | 'medium' | 'high';
}

interface LanguageMaturity {
  overall: 'initial' | 'developing' | 'defined' | 'managed';
  termCount: number;
  validatedTermCount: number;
  inconsistencyCount: number;
}
```

## Usage Examples

### Creating Domain Terms

```typescript
const service = createDomainDiscoveryService(
  termRepo,
  contextRepo,
  eventRepo,
  capabilityRepo
);

const result = await service.createTerm({
  projectId: 'proj_123',
  term: 'Order',
  definition: 'A request from a customer to purchase products',
  synonyms: ['Purchase', 'Transaction'],
  context: 'E-commerce order processing',
  examples: [
    'Customer places order for 2 books',
    'Order contains customer info, items, and payment method'
  ],
  source: 'stakeholder'
});

if (result.ok) {
  console.log('Created term:', result.value.termId);
}
```

### Creating Bounded Contexts

```typescript
const result = await service.createContext({
  projectId: 'proj_123',
  name: 'Order Management',
  description: 'Handles order lifecycle from placement to fulfillment',
  type: 'core',
  domain: 'Order processing and fulfillment',
  entities: [
    { name: 'Order', description: 'Customer order' },
    { name: 'OrderItem', description: 'Item in an order' },
    { name: 'Payment', description: 'Payment information' }
  ],
  domainEvents: [
    { name: 'OrderPlaced', description: 'Customer placed order' },
    { name: 'OrderFulfilled', description: 'Order shipped' }
  ]
});
```

### Detecting Language Inconsistencies

```typescript
const inconsistencies = await service.detectLanguageInconsistencies('proj_123');

if (inconsistencies.ok) {
  inconsistencies.value.forEach(incon => {
    console.log(`Term: ${incon.term}`);
    console.log(`Severity: ${incon.severity}`);
    console.log('Definitions:');
    incon.definitions.forEach(def => {
      console.log(`  ${def.contextId}: ${def.definition}`);
    });
    console.log(`Resolution: ${incon.resolution}`);
  });
}
```

### Building Capability Map

```typescript
const map = await service.buildCapabilityMap('proj_123');

if (map.ok) {
  console.log('Business Capabilities:');
  map.value.capabilities.forEach(cap => {
    const indent = '  '.repeat(cap.level - 1);
    console.log(`${indent}${cap.name} (Level ${cap.level})`);
    console.log(`${indent}  Maturity: ${cap.currentMaturity} → ${cap.targetMaturity}`);
    console.log(`${indent}  Importance: ${cap.strategicImportance}`);
  });
}
```

## Best Practices

### 1. Build Ubiquitous Language Early

```typescript
// ✅ Good - Define terms before design
const terms = await extractTermsFromInterviews(stakeholders);
for (const term of terms) {
  await service.createTerm(term);
}

// Then use terms in design
const context = await service.createContext({
  // Use defined terms
  entities: terms.filter(t => t.isEntity)
});
```

### 2. Identify Bounded Contexts by Language

```typescript
// ✅ Good - Different language = different context
const suggestions = await service.suggestContextBoundaries('proj_123');
suggestions.value.forEach(suggestion => {
  if (suggestion.confidence > 0.8) {
    await service.createContext({
      name: suggestion.suggestedContext,
      entities: suggestion.entities
    });
  }
});
```

### 3. Map Capabilities to Contexts

```typescript
// ✅ Good - Align capabilities with contexts
const capabilities = await service.listCapabilitiesByProject('proj_123');
const contexts = await service.listContextsByProject('proj_123');

capabilities.forEach(cap => {
  const relatedContexts = contexts.filter(ctx => 
    ctx.domain.includes(cap.name)
  );
  // Ensure each capability has at least one context
});
```

### 4. Validate Terms with Stakeholders

```typescript
// ✅ Good - Validate before using
const terms = await service.listTermsByProject('proj_123');
const unvalidated = terms.value.filter(t => t.status === 'proposed');

for (const term of unvalidated) {
  const validated = await validateTermWithStakeholders(term);
  if (validated) {
    await service.updateTerm({ ...term, status: 'validated' });
  }
}
```

## Known Limitations

1. **Manual Discovery**: Requires stakeholder interviews and analysis
2. **Subjective Boundaries**: Context boundaries are subjective
3. **No Auto-Detection**: Cannot automatically discover domain
4. **Limited Validation**: Validation requires human review
5. **No Visualization**: No visual domain maps (Phase 4.5)

## Future Enhancements (Phase 4.5)

1. **AI-Powered Discovery**: Use LLMs to extract terms from documents
2. **Auto-Boundary Detection**: AI-suggested context boundaries
3. **Visual Domain Maps**: Generate visual context maps
4. **Event Storming Support**: Facilitate event storming workshops
5. **Integration with Code**: Extract domain from codebase

## References

- [Requirement Discovery](./requirement-discovery.md)
- [Stakeholder & Goal](./stakeholder-goal.md)
- [Blueprint Generation](./blueprint-generation.md)

---

**Document Version**: 1.0.0  
**Last Updated**: 2026-07-30  
**Maintainers**: ORIVOX Architecture Team
