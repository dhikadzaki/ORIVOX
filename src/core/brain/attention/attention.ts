import { AttentionPriority } from '../brain.types.js';
import { Context } from '../context/index.js';

export interface Attention {
  focus(request: string, context: Context): AttentionPriority[];
}

const keywordWeights: Record<string, string[]> = {
  Security: ['security', 'secure', 'auth', 'authentication', 'authorization', 'encrypt', 'privacy', 'owasp'],
  Performance: ['performance', 'fast', 'latency', 'throughput', 'optimize', 'slow'],
  Scalability: ['scalable', 'scale', 'high-load', 'concurrent', 'traffic', 'growth'],
  Maintainability: ['maintain', 'maintainable', 'clean', 'refactor', 'legacy', 'readable'],
  Reliability: ['reliable', 'availability', 'uptime', 'failure', 'disaster', 'recovery'],
  Cost: ['cost', 'cheap', 'budget', 'expensive', 'operational'],
  Usability: ['usability', 'user', 'experience', 'ux', 'interface'],
};

export const createAttention = (): Attention => {
  return {
    focus: (request: string, context: Context): AttentionPriority[] => {
      const text = request.toLowerCase();
      const priorities: AttentionPriority[] = [];

      for (const [dimension, keywords] of Object.entries(keywordWeights)) {
        const score = keywords.reduce((sum, keyword) => {
          return text.includes(keyword) ? sum + 30 : sum;
        }, 0);
        const contextBoost = context.get(dimension) ? 20 : 0;
        priorities.push({
          dimension,
          weight: Math.min(100, score + contextBoost),
        });
      }

      priorities.sort((a, b) => b.weight - a.weight);
      return priorities;
    },
  };
};
