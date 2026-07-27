import { ArchitectureStyle } from '../styles/index.js';
import { ArchitectureConstraints } from '../validators/constraint-validator.js';
import { createRuleEngine } from './rule-engine.js';
import { createScoringEngine } from './scoring-engine.js';
import {
  RecommendationRequest,
  RecommendationResult,
  RuleMatch,
  StyleScore,
} from './types.js';

const confidenceFromConstraints = (
  constraints: ArchitectureConstraints,
  topScore: number
): number => {
  const provided = Object.values(constraints).filter((v) => v !== undefined).length;
  let base = Math.min(100, provided * 15 + 20);
  if (topScore > 80) base += 10;
  if (topScore < 50) base -= 20;
  return Math.max(0, Math.min(100, base));
};

const buildReasoning = (
  topStyle: ArchitectureStyle,
  ruleMatches: RuleMatch[],
  topScore: StyleScore,
  constraints: ArchitectureConstraints
): string => {
  const parts: string[] = [
    `The recommendation is based on ${Object.values(constraints).filter(Boolean).length} constraint(s), rule matches, and dimensional scoring.`,
  ];

  const matchingRule = ruleMatches.find(
    (match) => match.recommendedStyleId === topStyle.id
  );
  if (matchingRule) {
    parts.push(
      `Rule "${matchingRule.description}" strongly points to ${topStyle.name}.`
    );
  } else {
    parts.push(
      `No matched rule directly targets ${topStyle.name}; dimensional scoring selected it.`
    );
  }

  const bestDimension = topScore.dimensions.reduce((best, current) =>
    current.score > best.score ? current : best
  );
  const worstDimension = topScore.dimensions.reduce((worst, current) =>
    current.score < worst.score ? current : worst
  );

  parts.push(
    `Strongest dimension: ${bestDimension.name} (${bestDimension.score}).`,
    `Weakest dimension: ${worstDimension.name} (${worstDimension.score}).`
  );

  return parts.join(' ');
};

const buildTradeoffs = (style: ArchitectureStyle, topScore: StyleScore): string[] => {
  return [
    ...style.tradeoffs,
    `${style.name} scores ${topScore.dimensions.find((d) => d.name === 'Complexity')?.score ?? 0} on Complexity and ${topScore.dimensions.find((d) => d.name === 'OperationalCost')?.score ?? 0} on Operational Cost.`,
  ];
};

export interface RecommendationEngine {
  recommend(
    request: RecommendationRequest,
    styles: ArchitectureStyle[]
  ): RecommendationResult;
}

export const createRecommendationEngine = (): RecommendationEngine => {
  const ruleEngine = createRuleEngine();
  const scoringEngine = createScoringEngine();

  return {
    recommend: (
      request: RecommendationRequest,
      styles: ArchitectureStyle[]
    ): RecommendationResult => {
      const ruleMatches = ruleEngine.evaluate(request.constraints);
      const scores = scoringEngine.evaluate(styles, request.constraints);

      const ruleStyleScores: Record<string, number> = {};
      for (const match of ruleMatches) {
        ruleStyleScores[match.recommendedStyleId] =
          (ruleStyleScores[match.recommendedStyleId] ?? 0) + match.score;
      }

      const styleById = new Map(styles.map((s) => [s.id, s]));

      const scored = scores.map((score) => {
        const bonus = ruleStyleScores[score.styleId] ?? 0;
        const overall = Math.min(100, score.overall + bonus);
        return { ...score, overall };
      });

      const sorted = [...scored].sort((a, b) => b.overall - a.overall);
      const top = sorted[0];
      if (!top) {
        throw new Error('No styles available for recommendation.');
      }

      const alternatives = sorted
        .slice(1, 4)
        .filter((s) => s.overall > 0)
        .map((s) => s.styleId);

      const topStyle = styleById.get(top.styleId);
      if (!topStyle) {
        throw new Error(`Unknown style ${top.styleId}`);
      }

      const confidence = confidenceFromConstraints(
        request.constraints,
        top.overall
      );

      const reasoning = buildReasoning(
        topStyle,
        ruleMatches,
        top,
        request.constraints
      );

      const tradeoffs = buildTradeoffs(topStyle, top);

      return {
        recommendedStyleId: top.styleId,
        alternativeStyleIds: alternatives,
        confidence,
        scores: scored,
        ruleMatches,
        reasoning,
        tradeoffs,
      };
    },
  };
};
