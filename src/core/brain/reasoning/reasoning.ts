import { Conclusion } from '../brain.types.js';
import { Attention } from '../attention/index.js';
import { Context } from '../context/index.js';
import { Retrieval } from '../retrieval/index.js';

export interface Reasoning {
  reason(request: string, retrieval: Retrieval, context: Context, attention: Attention): Conclusion[];
}

export const createReasoning = (): Reasoning => {
  return {
    reason: (
      request: string,
      retrieval: Retrieval,
      context: Context,
      attention: Attention
    ): Conclusion[] => {
      const priorities = attention.focus(request, context);
      const items = retrieval.search(request);
      const conclusions: Conclusion[] = [];

      if (priorities.length > 0 && priorities[0].weight > 0) {
        conclusions.push({
          id: 'c-attention-1',
          source: 'attention',
          content: `Primary attention dimension: ${priorities[0].dimension} (${priorities[0].weight}%).`,
          confidence: priorities[0].weight,
        });
      }

      const topItems = items.slice(0, 5);
      for (const item of topItems) {
        conclusions.push({
          id: `c-retrieval-${item.source}-${item.category}-${item.content.slice(0, 20)}`,
          source: 'retrieval',
          content: `${item.source} [${item.category}]: ${item.content}`,
          confidence: Math.min(100, item.relevance * 20),
        });
      }

      if (context.get('domain')) {
        conclusions.push({
          id: 'c-context-domain',
          source: 'context',
          content: `Domain context: ${String(context.get('domain'))}`,
          confidence: 70,
        });
      }

      if (context.get('constraints')) {
        conclusions.push({
          id: 'c-context-constraints',
          source: 'context',
          content: `Known constraints: ${JSON.stringify(context.get('constraints'))}`,
          confidence: 70,
        });
      }

      return conclusions;
    },
  };
};
