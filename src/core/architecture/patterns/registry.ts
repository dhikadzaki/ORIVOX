import { patterns } from './data.js';
import { DesignPattern, PatternRegistry } from './types.js';
import { cloneFrozen } from '../../deep-freeze.js';

export const createPatternRegistry = (): PatternRegistry => {
  const byId = new Map(patterns.map((p) => [p.id, p]));

  return {
    getAll: (): DesignPattern[] => cloneFrozen<DesignPattern[]>(patterns),
    getById: (id: string): DesignPattern | undefined => {
      const pattern = byId.get(id);
      return pattern ? cloneFrozen<DesignPattern>(pattern) : undefined;
    },
    getByCategory: (category: DesignPattern['category']): DesignPattern[] =>
      cloneFrozen<DesignPattern[]>(
        patterns.filter((p) => p.category === category)
      ),
  };
};
