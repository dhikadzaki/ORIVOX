import { describe, it } from 'node:test';
import assert from 'node:assert';

import {
  createPrincipleRegistry,
  createPatternRegistry,
  createStyleRegistry,
  createStandardRegistry,
  createQualityRegistry,
  createTechnologyRegistry,
  createKnowledgeRegistry,
  createRuleEngine,
  createScoringEngine,
  createRecommendationEngine,
  createDecisionEngine,
  scoreDimensions,
  principles,
  patterns,
  styles,
  standards,
  qualityAttributes,
  technologies,
  ArchitectureConstraints,
  validateConstraints,
} from '../../../src/core/architecture/index.js';

interface NamedRegistry<T extends { id: string; name: string }> {
  getAll(): T[];
  getById(id: string): T | undefined;
}

const assertRegistryReturnsDefensiveCopies = <
  T extends { id: string; name: string },
>(
  registry: NamedRegistry<T>,
  mutateNestedValue: (item: T) => void
): void => {
  const all = registry.getAll();
  const item = all[0];
  assert(item);
  const expected = structuredClone(item);
  const expectedLength = all.length;

  item.name = 'Mutated';
  mutateNestedValue(item);
  all.length = 0;

  assert.strictEqual(registry.getAll().length, expectedLength);
  assert.deepStrictEqual(registry.getById(expected.id), expected);

  const byId = registry.getById(expected.id);
  assert(byId);
  byId.name = 'Mutated again';
  mutateNestedValue(byId);
  assert.deepStrictEqual(registry.getById(expected.id), expected);
};

describe('Architecture Knowledge Engine', () => {
  it('knowledge registry summarizes all domains', () => {
    const summary = createKnowledgeRegistry().getSummary();

    assert(summary.principles > 0);
    assert(summary.patterns > 0);
    assert(summary.styles > 0);
    assert(summary.standards > 0);
    assert(summary.qualityAttributes > 0);
    assert(summary.technologies > 0);
    assert(summary.rules > 0);
    assert(summary.dimensions.length > 0);
  });

  it('principle registry contains the required principles', () => {
    const registry = createPrincipleRegistry();
    const names = registry.getAll().map((p) => p.name);

    assert(names.includes('SOLID'));
    assert(names.includes('DRY'));
    assert(names.includes('KISS'));
    assert(names.includes('YAGNI'));
    assert(names.includes('Separation of Concerns'));
    assert(names.includes('High Cohesion'));
    assert(names.includes('Low Coupling'));
    assert(names.includes('Dependency Inversion'));
  });

  it('pattern registry contains the required patterns', () => {
    const registry = createPatternRegistry();
    const names = registry.getAll().map((p) => p.name);

    assert(names.includes('Factory'));
    assert(names.includes('Builder'));
    assert(names.includes('Observer'));
    assert(names.includes('Strategy'));
    assert(names.includes('Decorator'));
    assert(names.includes('Facade'));
    assert(names.includes('Mediator'));
    assert(names.includes('Command'));
    assert(names.includes('State'));
    assert(names.includes('Adapter'));
    assert(names.includes('Proxy'));
    assert(names.includes('Composite'));
    assert(names.includes('Bridge'));
    assert(names.includes('Singleton'));
    assert(names.includes('Repository'));
  });

  it('style registry contains the required styles', () => {
    const registry = createStyleRegistry();
    const names = registry.getAll().map((s) => s.name);

    assert(names.includes('Layered Architecture'));
    assert(names.includes('Clean Architecture'));
    assert(names.includes('Hexagonal Architecture'));
    assert(names.includes('Onion Architecture'));
    assert(names.includes('MVC'));
    assert(names.includes('MVVM'));
    assert(names.includes('Modular Monolith'));
    assert(names.includes('Microservices'));
    assert(names.includes('Event-Driven Architecture'));
    assert(names.includes('CQRS'));
    assert(names.includes('Pipe and Filter'));
    assert(names.includes('Microkernel'));
  });

  it('quality registry contains the required attributes', () => {
    const registry = createQualityRegistry();
    const names = registry.getAll().map((q) => q.name);

    assert(names.includes('Performance'));
    assert(names.includes('Reliability'));
    assert(names.includes('Availability'));
    assert(names.includes('Maintainability'));
    assert(names.includes('Security'));
    assert(names.includes('Scalability'));
    assert(names.includes('Portability'));
    assert(names.includes('Usability'));
    assert(names.includes('Compatibility'));
  });

  it('standard registry contains the required standards', () => {
    const registry = createStandardRegistry();
    const names = registry.getAll().map((s) => s.name);

    assert(names.includes('C4 Model'));
    assert(names.includes('Architecture Decision Record'));
    assert(names.includes('Arc42'));
    assert(names.includes('OpenAPI'));
    assert(names.includes('REST'));
    assert(names.includes('OWASP ASVS'));
    assert(names.includes('OWASP Top 10'));
    assert(names.includes('ISO/IEC 25010'));
    assert(names.includes('RFC'));
  });

  it('technology registry contains the required technologies', () => {
    const registry = createTechnologyRegistry();
    const names = registry.getAll().map((t) => t.name);

    assert(names.includes('Node.js'));
    assert(names.includes('.NET'));
    assert(names.includes('Java'));
    assert(names.includes('Go'));
    assert(names.includes('Rust'));
    assert(names.includes('Python'));
    assert(names.includes('PostgreSQL'));
    assert(names.includes('MySQL'));
    assert(names.includes('MongoDB'));
    assert(names.includes('Redis'));
    assert(names.includes('Kafka'));
    assert(names.includes('RabbitMQ'));
    assert(names.includes('Docker'));
    assert(names.includes('Kubernetes'));
    assert(names.includes('Nginx'));
  });

  it('returns defensive deep copies from every legacy catalog registry', () => {
    assertRegistryReturnsDefensiveCopies(createPrincipleRegistry(), (item) => {
      item.advantages.push('Mutated');
    });
    assertRegistryReturnsDefensiveCopies(createPatternRegistry(), (item) => {
      item.applicability.push('Mutated');
    });
    assertRegistryReturnsDefensiveCopies(createStyleRegistry(), (item) => {
      item.benefits.push('Mutated');
    });
    assertRegistryReturnsDefensiveCopies(createStandardRegistry(), (item) => {
      item.references.push('Mutated');
    });
    assertRegistryReturnsDefensiveCopies(createQualityRegistry(), (item) => {
      item.tradeoffs.push('Mutated');
    });
    assertRegistryReturnsDefensiveCopies(createTechnologyRegistry(), (item) => {
      item.strengths.push('Mutated');
    });

    const principleRegistry = createPrincipleRegistry();
    const principle = principleRegistry.findByName('SOLID');
    assert(principle);
    principle.references.push('Mutated');
    assert(!principleRegistry.findByName('SOLID')?.references.includes('Mutated'));

    const patternRegistry = createPatternRegistry();
    const pattern = patternRegistry.getByCategory('creational')[0];
    assert(pattern);
    pattern.examples.push('Mutated');
    assert(
      !patternRegistry
        .getByCategory('creational')[0]
        ?.examples.includes('Mutated')
    );

    const technologyRegistry = createTechnologyRegistry();
    const technology = technologyRegistry.getByCategory('language')[0];
    assert(technology);
    technology.useCases.push('Mutated');
    assert(
      !technologyRegistry
        .getByCategory('language')[0]
        ?.useCases.includes('Mutated')
    );
  });

  it('returns defensive catalog copies from aggregate registries and engines', () => {
    const knowledgeRegistry = createKnowledgeRegistry();
    const summary = knowledgeRegistry.getSummary();
    summary.dimensions[0] = 'Mutated';
    assert(!knowledgeRegistry.getSummary().dimensions.includes('Mutated'));

    const decisionEngine = createDecisionEngine();
    const styles = decisionEngine.getAllStyles();
    const expectedStyle = structuredClone(styles[0]);
    assert(expectedStyle);
    styles[0].benefits.push('Mutated');
    styles.length = 0;
    assert.deepStrictEqual(decisionEngine.getAllStyles()[0], expectedStyle);
  });

  it('deeply freezes exported canonical catalogs and scoring dimensions', () => {
    for (const catalog of [
      principles,
      patterns,
      styles,
      standards,
      qualityAttributes,
      technologies,
    ]) {
      assert(Object.isFrozen(catalog));
      assert(Object.isFrozen(catalog[0]));
    }
    assert(Object.isFrozen(styles[0].benefits));
    assert(Object.isFrozen(scoreDimensions));
    assert.throws(
      () => (styles[0].benefits as unknown as string[]).push('Mutated'),
      TypeError
    );
    assert.throws(
      () => (scoreDimensions as unknown as string[]).push('Mutated'),
      TypeError
    );
  });

  it('rule engine recommends modular monolith for small team and single deployment', () => {
    const engine = createRuleEngine();
    const constraints: ArchitectureConstraints = {
      teamSize: 'small',
      domainComplexity: 'small',
      deploymentUnit: 'single',
    };
    const matches = engine.evaluate(constraints);

    assert(matches.some((m) => m.recommendedStyleId === 'modular-monolith'));
  });

  it('rule engine recommends event driven for high throughput async loose coupling', () => {
    const engine = createRuleEngine();
    const constraints: ArchitectureConstraints = {
      throughput: 'high',
      communicationStyle: 'async',
      coupling: 'loose',
    };
    const matches = engine.evaluate(constraints);

    assert(matches.some((m) => m.recommendedStyleId === 'event-driven'));
  });

  it('scoring engine produces scores in 0-100 range', () => {
    const styles = createStyleRegistry().getAll();
    const constraints: ArchitectureConstraints = {
      teamSize: 'small',
      deploymentUnit: 'single',
    };
    const scores = createScoringEngine().evaluate(styles, constraints);

    assert(scores.length > 0);
    for (const score of scores) {
      assert(score.overall >= 0 && score.overall <= 100);
      assert(score.dimensions.length === scoreDimensions.length);
      for (const dimension of score.dimensions) {
        assert(dimension.score >= 0 && dimension.score <= 100);
      }
    }
  });

  it('recommendation engine returns a top style with alternatives and reasoning', () => {
    const styles = createStyleRegistry().getAll();
    const constraints: ArchitectureConstraints = {
      teamSize: 'small',
      domainComplexity: 'small',
      deploymentUnit: 'single',
    };
    const result = createRecommendationEngine().recommend(
      { constraints },
      styles
    );

    assert(result.recommendedStyleId.length > 0);
    assert(result.confidence >= 0 && result.confidence <= 100);
    assert(result.scores.length > 0);
    assert(result.reasoning.length > 0);
    assert(result.tradeoffs.length > 0);
  });

  it('cites a matched rule that targets the selected recommendation', () => {
    const result = createDecisionEngine().recommend({
      constraints: {
        teamSize: 'small',
        deploymentUnit: 'multiple',
        throughput: 'high',
        communicationStyle: 'async',
        coupling: 'loose',
      },
    });
    const firstRule = result.ruleMatches[0];
    const selectedRule = result.ruleMatches.find(
      (match) => match.recommendedStyleId === result.recommendedStyleId
    );

    assert(firstRule);
    assert.notStrictEqual(firstRule.recommendedStyleId, result.recommendedStyleId);
    assert(selectedRule);
    assert(result.reasoning.includes(`Rule "${selectedRule.description}"`));
    assert(!result.reasoning.includes(`Rule "${firstRule.description}"`));
  });

  it('explains when no matched rule targets the selected recommendation', () => {
    const result = createDecisionEngine().recommend({
      constraints: { teamSize: 'medium' },
    });

    assert.strictEqual(result.ruleMatches.length, 0);
    assert(result.reasoning.includes('No matched rule directly targets'));
  });

  it('decision engine recommends modular monolith for small team and single deployment', () => {
    const engine = createDecisionEngine();
    const result = engine.recommend({
      constraints: {
        teamSize: 'small',
        domainComplexity: 'small',
        deploymentUnit: 'single',
      },
    });

    assert.strictEqual(result.recommendedStyleId, 'modular-monolith');
  });

  it('decision engine recommends event driven for high throughput async loose coupling', () => {
    const engine = createDecisionEngine();
    const result = engine.recommend({
      constraints: {
        throughput: 'high',
        communicationStyle: 'async',
        coupling: 'loose',
      },
    });

    assert.strictEqual(result.recommendedStyleId, 'event-driven');
  });

  it('decision engine rejects empty constraints', () => {
    const engine = createDecisionEngine();

    assert.throws(() => {
      engine.recommend({ constraints: {} });
    });
  });

  it('rejects unknown constraint keys even when their values are undefined', () => {
    const validation = validateConstraints({
      teamSize: 'small',
      unexpected: undefined,
    } as ArchitectureConstraints & { unexpected?: string });

    assert.strictEqual(validation.valid, false);
    assert(
      validation.errors.some((error) =>
        error.includes("Unknown architecture constraint 'unexpected'")
      )
    );
  });

  it('rejects non-object constraint inputs without throwing', () => {
    for (const constraints of [null, [], 'small', 1]) {
      const validation = validateConstraints(
        constraints as unknown as ArchitectureConstraints
      );

      assert.strictEqual(validation.valid, false);
      assert(
        validation.errors.includes(
          'Architecture constraints must be provided as an object.'
        )
      );
    }
  });
});
