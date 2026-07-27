import {
  ArchitectureStyle,
  createStyleRegistry,
} from '../styles/index.js';
import {
  ArchitectureConstraints,
  validateConstraints,
  ConstraintValidation,
} from '../validators/index.js';
import { createRecommendationEngine } from './recommendation-engine.js';
import { RecommendationRequest, RecommendationResult } from './types.js';

export interface DecisionEngine {
  validate(constraints: ArchitectureConstraints): ConstraintValidation;
  recommend(request: RecommendationRequest): RecommendationResult;
  getAllStyles(): ArchitectureStyle[];
}

export const createDecisionEngine = (): DecisionEngine => {
  const styleRegistry = createStyleRegistry();
  const recommendationEngine = createRecommendationEngine();
  const styles = styleRegistry.getAll();

  return {
    validate: (constraints: ArchitectureConstraints): ConstraintValidation => {
      return validateConstraints(constraints);
    },
    recommend: (request: RecommendationRequest): RecommendationResult => {
      const validation = validateConstraints(request.constraints);
      if (!validation.valid) {
        throw new Error(
          `Invalid recommendation request: ${validation.errors.join(', ')}`
        );
      }
      return recommendationEngine.recommend(request, styles);
    },
    getAllStyles: (): ArchitectureStyle[] => structuredClone(styles),
  };
};
