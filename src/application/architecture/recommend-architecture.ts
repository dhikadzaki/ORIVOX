import {
  createDecisionEngine,
  RecommendationRequest,
  RecommendationResult,
} from '../../core/architecture/index.js';

export const recommendArchitecture = async (
  request: RecommendationRequest
): Promise<RecommendationResult> => {
  return createDecisionEngine().recommend(request);
};
