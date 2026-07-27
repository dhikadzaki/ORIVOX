import { ArchitectureStyle } from '../styles/index.js';
import { ArchitectureConstraints } from '../validators/constraint-validator.js';
import { deepFreeze } from '../../deep-freeze.js';
import { DimensionScore, StyleScore } from './types.js';

const levelValue = (level: 'low' | 'medium' | 'high'): number => {
  switch (level) {
    case 'low':
      return 1;
    case 'medium':
      return 2;
    case 'high':
      return 3;
  }
};

const baseDimensionScore = (
  style: ArchitectureStyle,
  dimension: string
): number => {
  const complexity = levelValue(style.complexity);
  const maintainability = levelValue(style.maintainability);
  const scalability = levelValue(style.scalability);

  switch (dimension) {
    case 'Security':
      return 70;
    case 'Scalability':
      return scalability * 33;
    case 'Performance':
      return style.id === 'event-driven' || style.id === 'microservices'
        ? 90
        : style.id === 'modular-monolith' || style.id === 'clean'
          ? 70
          : 50;
    case 'Maintainability':
      return maintainability * 33;
    case 'Complexity':
      return 100 - complexity * 33;
    case 'OperationalCost':
      return 100 - complexity * 30;
    case 'DeveloperExperience':
      return complexity === 1 ? 85 : complexity === 2 ? 70 : 55;
    default:
      return 50;
  }
};

const applyConstraintAdjustments = (
  style: ArchitectureStyle,
  constraints: ArchitectureConstraints,
  base: Record<string, number>
): Record<string, number> => {
  const adjusted: Record<string, number> = { ...base };

  const apply = (dimension: string, delta: number) => {
    adjusted[dimension] = Math.max(0, Math.min(100, adjusted[dimension] + delta));
  };

  const recommended = levelValue(style.recommendedTeamSize === 'small' ? 'low' : style.recommendedTeamSize === 'medium' ? 'medium' : 'high');
  const actualTeam = constraints.teamSize
    ? levelValue(
        constraints.teamSize === 'small'
          ? 'low'
          : constraints.teamSize === 'medium'
            ? 'medium'
            : 'high'
      )
    : recommended;

  if (constraints.teamSize) {
    if (actualTeam < recommended) {
      apply('DeveloperExperience', -10);
      apply('OperationalCost', 10);
    } else if (actualTeam > recommended) {
      apply('DeveloperExperience', 10);
    }
  }

  if (constraints.deploymentUnit === 'single') {
    if (style.id === 'microservices') {
      apply('OperationalCost', -20);
      apply('Complexity', -20);
      apply('Scalability', -10);
    } else if (style.id === 'modular-monolith' || style.id === 'layered') {
      apply('OperationalCost', 10);
      apply('Complexity', 10);
    }
  }

  if (constraints.deploymentUnit === 'multiple') {
    if (style.id === 'microservices' || style.id === 'event-driven') {
      apply('Scalability', 10);
      apply('OperationalCost', -5);
    } else if (style.id === 'layered' || style.id === 'modular-monolith') {
      apply('Scalability', -10);
    }
  }

  if (constraints.throughput === 'high') {
    if (style.scalability === 'high') {
      apply('Scalability', 10);
      apply('Performance', 10);
    } else {
      apply('Performance', -20);
    }
  }

  if (constraints.communicationStyle === 'async') {
    if (style.id === 'event-driven' || style.id === 'cqrs') {
      apply('Scalability', 10);
      apply('Performance', 10);
    } else if (style.id === 'layered' || style.id === 'mvc') {
      apply('Scalability', -10);
    }
  }

  if (constraints.communicationStyle === 'sync') {
    if (style.id === 'layered' || style.id === 'clean' || style.id === 'mvc') {
      apply('Performance', 10);
    } else if (style.id === 'event-driven' || style.id === 'cqrs') {
      apply('Performance', -10);
    }
  }

  if (constraints.coupling === 'loose') {
    if (style.id === 'microservices' || style.id === 'event-driven' || style.id === 'hexagonal') {
      apply('Maintainability', 10);
      apply('Scalability', 10);
    } else if (style.id === 'layered') {
      apply('Maintainability', -10);
    }
  }

  if (constraints.latency === 'low') {
    if (style.id === 'layered' || style.id === 'modular-monolith') {
      apply('Performance', 10);
    } else if (style.id === 'event-driven' || style.id === 'cqrs') {
      apply('Performance', -10);
    }
  }

  if (constraints.domainBoundaries === 'emerging') {
    if (style.id === 'microservices') {
      apply('Maintainability', -20);
      apply('Complexity', -20);
    } else if (style.id === 'modular-monolith') {
      apply('Maintainability', 10);
    }
  }

  if (constraints.domainComplexity === 'small') {
    if (style.complexity === 'low') {
      apply('DeveloperExperience', 10);
      apply('Complexity', 10);
    } else if (style.complexity === 'high') {
      apply('Complexity', -10);
    }
  }

  return adjusted;
};

export const scoreDimensions = deepFreeze<string[]>([
  'Security',
  'Scalability',
  'Performance',
  'Maintainability',
  'Complexity',
  'OperationalCost',
  'DeveloperExperience',
]);

export interface ScoringEngine {
  evaluate(styles: ArchitectureStyle[], constraints: ArchitectureConstraints): StyleScore[];
}

export const createScoringEngine = (): ScoringEngine => {
  return {
    evaluate: (
      styles: ArchitectureStyle[],
      constraints: ArchitectureConstraints
    ): StyleScore[] => {
      return styles.map((style) => {
        const base: Record<string, number> = {};
        for (const dimension of scoreDimensions) {
          base[dimension] = baseDimensionScore(style, dimension);
        }

        const adjusted = applyConstraintAdjustments(style, constraints, base);

        const dimensions: DimensionScore[] = scoreDimensions.map((name) => ({
          name,
          score: adjusted[name],
        }));

        const overall = Math.round(
          dimensions.reduce((sum, d) => sum + d.score, 0) / dimensions.length
        );

        return {
          styleId: style.id,
          dimensions,
          overall,
        };
      });
    },
  };
};
