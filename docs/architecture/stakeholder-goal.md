# Stakeholder & Goal Modeling

## Overview

The Stakeholder & Goal Modeling module provides tools for identifying stakeholders, their goals, and detecting potential conflicts or missing stakeholders in architectural decisions.

## Core Concepts

### Stakeholder

Represents a person or group with interest in the architecture:

```typescript
interface Stakeholder {
  stakeholderId: string;
  projectId: string;
  name: string;
  role: StakeholderRole;
  influence: InfluenceLevel;
  interest: InterestLevel;
  concerns: string[];
  goals: string[]; // Goal IDs
  communicationPreference: CommunicationPreference;
  status: StakeholderStatus;
  createdAt: string;
  updatedAt: string;
}

type StakeholderRole = 
  | 'executive_sponsor'
  | 'product_owner'
  | 'architect'
  | 'developer'
  | 'operations'
  | 'security'
  | 'end_user'
  | 'customer'
  | 'regulator'
  | 'vendor'
  | 'other';

type InfluenceLevel = 'high' | 'medium' | 'low';
type InterestLevel = 'high' | 'medium' | 'low';
type StakeholderStatus = 'active' | 'inactive' | 'archived';

interface CommunicationPreference {
  frequency: 'daily' | 'weekly' | 'monthly' | 'as_needed';
  format: 'email' | 'meeting' | 'report' | 'dashboard';
  detailLevel: 'high_level' | 'detailed' | 'technical';
}
```

### Goal

Represents an objective that stakeholders want to achieve:

```typescript
interface Goal {
  goalId: string;
  projectId: string;
  title: string;
  description: string;
  type: GoalType;
  priority: Priority;
  successCriteria: SuccessCriterion[];
  stakeholders: string[]; // Stakeholder IDs
  dependencies: string[]; // Other goal IDs
  conflicts: string[]; // Conflicting goal IDs
  status: GoalStatus;
  provenance: ProvenanceRecord;
  createdAt: string;
  updatedAt: string;
}

type GoalType = 
  | 'business'           // Revenue, market share
  | 'technical'          // Performance, scalability
  | 'operational'        // Availability, maintainability
  | 'compliance'         // Regulatory, security
  | 'user_experience';  // Usability, satisfaction

type GoalStatus = 
  | 'proposed'
  | 'accepted'
  | 'in_progress'
  | 'achieved'
  | 'deferred'
  | 'rejected';

interface SuccessCriterion {
  criterionId: string;
  description: string;
  metric: string;
  target: string;
  measurement: MeasurementMethod;
  timeframe?: string;
}

interface MeasurementMethod {
  type: 'quantitative' | 'qualitative' | 'binary';
  tool?: string;
  frequency?: string;
  responsible?: string;
}
```

## Stakeholder Analysis

### Influence-Interest Matrix

Classify stakeholders by influence and interest:

```typescript
interface StakeholderMatrix {
  projectId: string;
  quadrants: {
    highInfluenceHighInterest: Stakeholder[];  // Manage closely
    highInfluenceLowInterest: Stakeholder[];   // Keep satisfied
    lowInfluenceHighInterest: Stakeholder[];   // Keep informed
    lowInfluenceLowInterest: Stakeholder[];    // Monitor
  };
  recommendations: StakeholderRecommendation[];
}

interface StakeholderRecommendation {
  stakeholderId: string;
  quadrant: Quadrant;
  engagementStrategy: string;
  communicationFrequency: string;
}

type Quadrant = 
  | 'manage_closely'
  | 'keep_satisfied'
  | 'keep_informed'
  | 'monitor';
```

### Missing Stakeholder Detection

Identifies potentially missing stakeholders:

```typescript
interface MissingStakeholderDetection {
  projectId: string;
  missingStakeholders: MissingStakeholderMatch[];
  confidence: number;
  reasoning: string;
}

interface MissingStakeholderMatch {
  suggestedRole: StakeholderRole;
  reason: string;
  importance: 'critical' | 'important' | 'nice_to_have';
  evidence: string[];
  example?: string;
}
```

**Detection Rules**:
- Projects with security requirements → Security stakeholder
- Projects with compliance requirements → Regulator/Compliance officer
- Projects with end users → User representative
- Projects with operations → Operations team
- Projects with external dependencies → Vendor contact

### Conflict Detection

Identifies conflicts between stakeholders:

```typescript
interface StakeholderConflict {
  conflictId: string;
  stakeholderA: string;
  stakeholderB: string;
  conflictType: ConflictType;
  description: string;
  severity: 'high' | 'medium' | 'low';
  suggestedResolution: string;
}

type ConflictType = 
  | 'goal_conflict'
  | 'priority_conflict'
  | 'resource_conflict'
  | 'timeline_conflict'
  | 'approach_conflict';
```

## Goal Analysis

### Goal Hierarchy

Organize goals in a hierarchy:

```typescript
interface GoalHierarchy {
  projectId: string;
  strategicGoals: Goal[];        // High-level business goals
  tacticalGoals: Goal[];         // Mid-level technical goals
  operationalGoals: Goal[];      // Low-level implementation goals
  relationships: GoalRelationship[];
}

interface GoalRelationship {
  parentGoalId: string;
  childGoalId: string;
  relationshipType: 'supports' | 'enables' | 'constrains' | 'conflicts';
  strength: 'strong' | 'moderate' | 'weak';
  reasoning: string;
}
```

### Conflicting Goal Detection

Identifies goals that conflict with each other:

```typescript
interface ConflictingGoalDetection {
  projectId: string;
  conflicts: GoalConflict[];
}

interface GoalConflict {
  conflictId: string;
  goalA: string;
  goalB: string;
  conflictType: GoalConflictType;
  severity: 'high' | 'medium' | 'low';
  description: string;
  tradeoffAnalysis: TradeoffAnalysis;
  suggestedResolution: string;
}

type GoalConflictType = 
  | 'direct_conflict'      // Goals cannot both be achieved
  | 'resource_conflict'    // Competing for same resources
  | 'timeline_conflict'    // Incompatible schedules
  | 'quality_conflict'     // Quality vs speed vs cost
  | 'scope_conflict';      // Different scope definitions

interface TradeoffAnalysis {
  optionA: TradeoffOption;
  optionB: TradeoffOption;
  hybridOption?: TradeoffOption;
  recommendation: string;
}

interface TradeoffOption {
  goalId: string;
  benefits: string[];
  costs: string[];
  risks: string[];
  stakeholders: string[];
}
```

### Unverifiable Outcome Detection

Identifies goals without measurable success criteria:

```typescript
interface UnverifiableOutcomeDetection {
  projectId: string;
  unverifiableGoals: UnverifiableGoalMatch[];
}

interface UnverifiableGoalMatch {
  goalId: string;
  issue: UnverifiableIssue;
  suggestion: string;
  importance: 'critical' | 'important' | 'nice_to_have';
}

type UnverifiableIssue = 
  | 'no_success_criteria'
  | 'vague_criteria'
  | 'unmeasurable_criteria'
  | 'no_timeframe'
  | 'no_responsible_party';
```

**Examples**:
- ❌ "Improve performance" → Suggest: "Reduce average response time to <200ms by Q3 2026"
- ❌ "Make it user-friendly" → Suggest: "Achieve SUS score >80 in user testing"
- ❌ "Ensure high availability" → Suggest: "Achieve 99.9% uptime measured monthly"

## Service Layer

### Stakeholder Goal Service

```typescript
interface StakeholderGoalService {
  // Stakeholder management
  createStakeholder(input: StakeholderInput): Promise<Result<Stakeholder>>;
  updateStakeholder(stakeholder: Stakeholder): Promise<Result<Stakeholder>>;
  findStakeholderById(stakeholderId: string): Promise<Result<Stakeholder>>;
  listStakeholdersByProject(projectId: string): Promise<Result<Stakeholder[]>>;
  
  // Goal management
  createGoal(input: GoalInput): Promise<Result<Goal>>;
  updateGoal(goal: Goal): Promise<Result<Goal>>;
  findGoalById(goalId: string): Promise<Result<Goal>>;
  listGoalsByProject(projectId: string): Promise<Result<Goal[]>>;
  
  // Analysis
  analyzeStakeholderMatrix(projectId: string): Promise<Result<StakeholderMatrix>>;
  detectMissingStakeholders(projectId: string): Promise<Result<MissingStakeholderDetection>>;
  detectStakeholderConflicts(projectId: string): Promise<Result<StakeholderConflict[]>>;
  detectConflictingGoals(projectId: string): Promise<Result<ConflictingGoalDetection>>;
  detectUnverifiableOutcomes(projectId: string): Promise<Result<UnverifiableOutcomeDetection>>;
  
  // Relationships
  linkGoalToStakeholder(goalId: string, stakeholderId: string): Promise<Result<void>>;
  linkGoals(parentGoalId: string, childGoalId: string, type: string): Promise<Result<void>>;
  buildGoalHierarchy(projectId: string): Promise<Result<GoalHierarchy>>;
}
```

## Repository Layer

### Stakeholder Repository

```typescript
interface StakeholderRepository {
  save(stakeholder: Stakeholder): Promise<void>;
  findById(stakeholderId: string): Promise<Stakeholder | null>;
  listByProject(projectId: string): Promise<Stakeholder[]>;
  listByRole(projectId: string, role: StakeholderRole): Promise<Stakeholder[]>;
  update(stakeholder: Stakeholder): Promise<void>;
  delete(stakeholderId: string): Promise<void>;
}
```

### Goal Repository

```typescript
interface GoalRepository {
  save(goal: Goal): Promise<void>;
  findById(goalId: string): Promise<Goal | null>;
  listByProject(projectId: string): Promise<Goal[]>;
  listByType(projectId: string, type: GoalType): Promise<Goal[]>;
  listByStakeholder(stakeholderId: string): Promise<Goal[]>;
  update(goal: Goal): Promise<void>;
  delete(goalId: string): Promise<void>;
}
```

## Usage Examples

### Creating Stakeholders

```typescript
const service = createStakeholderGoalService(
  stakeholderRepo,
  goalRepo
);

const result = await service.createStakeholder({
  projectId: 'proj_123',
  name: 'Jane Smith',
  role: 'product_owner',
  influence: 'high',
  interest: 'high',
  concerns: ['time_to_market', 'user_satisfaction'],
  communicationPreference: {
    frequency: 'weekly',
    format: 'meeting',
    detailLevel: 'high_level'
  }
});

if (result.ok) {
  console.log('Created stakeholder:', result.value.stakeholderId);
}
```

### Creating Goals

```typescript
const result = await service.createGoal({
  projectId: 'proj_123',
  title: 'Improve System Performance',
  description: 'Reduce response times to improve user experience',
  type: 'technical',
  priority: 'high',
  successCriteria: [
    {
      criterionId: 'sc_1',
      description: 'Average response time',
      metric: 'milliseconds',
      target: '<200',
      measurement: {
        type: 'quantitative',
        tool: 'APM',
        frequency: 'daily'
      },
      timeframe: 'Q3 2026'
    }
  ]
});
```

### Analyzing Stakeholder Matrix

```typescript
const matrix = await service.analyzeStakeholderMatrix('proj_123');

if (matrix.ok) {
  const { quadrants, recommendations } = matrix.value;
  
  console.log('Manage closely:', quadrants.manage_closely.length);
  console.log('Keep satisfied:', quadrants.keep_satisfied.length);
  console.log('Keep informed:', quadrants.keep_informed.length);
  console.log('Monitor:', quadrants.monitor.length);
  
  recommendations.forEach(rec => {
    console.log(`${rec.stakeholderId}: ${rec.engagementStrategy}`);
  });
}
```

### Detecting Conflicts

```typescript
const conflicts = await service.detectConflictingGoals('proj_123');

if (conflicts.ok) {
  conflicts.value.conflicts.forEach(conflict => {
    console.log(`Conflict: ${conflict.goalA} vs ${conflict.goalB}`);
    console.log(`Severity: ${conflict.severity}`);
    console.log(`Resolution: ${conflict.suggestedResolution}`);
  });
}
```

## Best Practices

### 1. Identify All Stakeholders Early

```typescript
// ✅ Good - Run detection at project start
const missing = await service.detectMissingStakeholders(projectId);
if (missing.ok && missing.value.missingStakeholders.length > 0) {
  missing.value.missingStakeholders.forEach(ms => {
    console.log(`Consider adding: ${ms.suggestedRole} - ${ms.reason}`);
  });
}
```

### 2. Define Measurable Success Criteria

```typescript
// ✅ Good - Specific and measurable
const goal = {
  title: 'Improve Performance',
  successCriteria: [{
    description: 'Average response time',
    metric: 'milliseconds',
    target: '<200',
    measurement: { type: 'quantitative', tool: 'APM' },
    timeframe: 'Q3 2026'
  }]
};

// ❌ Bad - Vague
const goal = {
  title: 'Make it fast',
  successCriteria: []
};
```

### 3. Detect and Resolve Conflicts Early

```typescript
// ✅ Good - Check for conflicts before committing
const conflicts = await service.detectConflictingGoals(projectId);
if (conflicts.ok && conflicts.value.conflicts.length > 0) {
  // Resolve conflicts before proceeding
  await resolveConflicts(conflicts.value.conflicts);
}
```

### 4. Use Influence-Interest Matrix

```typescript
// ✅ Good - Tailor communication to stakeholder quadrant
const matrix = await service.analyzeStakeholderMatrix(projectId);
matrix.value.recommendations.forEach(rec => {
  if (rec.quadrant === 'manage_closely') {
    scheduleWeeklyMeeting(rec.stakeholderId);
  } else if (rec.quadrant === 'keep_informed') {
    sendMonthlyReport(rec.stakeholderId);
  }
});
```

## Testing

### Unit Tests

```typescript
describe('Missing Stakeholder Detection', () => {
  it('detects missing security stakeholder', () => {
    const project = createProject({
      requirements: ['Encrypt all data', 'Implement OAuth']
    });
    
    const detection = detectMissingStakeholders(project);
    expect(detection.missingStakeholders).toContainEqual(
      expect.objectContaining({
        suggestedRole: 'security',
        importance: 'critical'
      })
    );
  });
});

describe('Conflicting Goal Detection', () => {
  it('detects quality vs speed conflicts', () => {
    const goals = [
      createGoal({ title: 'Minimize cost', priority: 'high' }),
      createGoal({ title: 'Maximize quality', priority: 'high' })
    ];
    
    const conflicts = detectConflictingGoals(goals);
    expect(conflicts.conflicts).toHaveLength(1);
    expect(conflicts.conflicts[0].conflictType).toBe('quality_conflict');
  });
});
```

## Known Limitations

1. **Subjective Analysis**: Influence and interest levels are subjective
2. **No Auto-Resolution**: Conflicts require human judgment to resolve
3. **Limited Context**: Detection based on patterns, not deep understanding
4. **Static Analysis**: Does not track stakeholder changes over time
5. **No Sentiment Analysis**: Cannot detect stakeholder satisfaction

## Future Enhancements (Phase 4.5)

1. **AI-Powered Analysis**: Use LLMs for deeper stakeholder understanding
2. **Sentiment Tracking**: Monitor stakeholder satisfaction over time
3. **Auto-Resolution Suggestions**: AI-generated conflict resolutions
4. **Integration with Requirements**: Link requirements to stakeholders and goals
5. **Visualization**: Stakeholder maps and goal hierarchies

## References

- [Requirement Discovery](./requirement-discovery.md)
- [Constraint & Evidence](./constraint-evidence.md)
- [Quality Attributes](./quality-attributes.md)

---

**Document Version**: 1.0.0  
**Last Updated**: 2026-07-30  
**Maintainers**: ORIVOX Architecture Team
