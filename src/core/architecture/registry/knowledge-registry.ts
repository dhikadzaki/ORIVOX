import { createPrincipleRegistry } from '../principles/index.js';
import { createPatternRegistry } from '../patterns/index.js';
import { createStyleRegistry } from '../styles/index.js';
import { createStandardRegistry } from '../standards/index.js';
import { createQualityRegistry } from '../quality/index.js';
import { createTechnologyRegistry } from '../technologies/index.js';
import { createRuleEngine } from '../decisions/index.js';

export interface KnowledgeSummary {
  principles: number;
  patterns: number;
  styles: number;
  standards: number;
  qualityAttributes: number;
  technologies: number;
  rules: number;
  dimensions: string[];
}

export interface KnowledgeRegistry {
  getSummary(): KnowledgeSummary;
}

export const createKnowledgeRegistry = (): KnowledgeRegistry => {
  const ruleEngine = createRuleEngine();
  return {
    getSummary: (): KnowledgeSummary => {
      return {
        principles: createPrincipleRegistry().getAll().length,
        patterns: createPatternRegistry().getAll().length,
        styles: createStyleRegistry().getAll().length,
        standards: createStandardRegistry().getAll().length,
        qualityAttributes: createQualityRegistry().getAll().length,
        technologies: createTechnologyRegistry().getAll().length,
        rules: ruleEngine.getRuleCount(),
        dimensions: [
          'Security',
          'Scalability',
          'Performance',
          'Maintainability',
          'Complexity',
          'OperationalCost',
          'DeveloperExperience',
        ],
      };
    },
  };
};
