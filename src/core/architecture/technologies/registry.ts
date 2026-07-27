import { technologies } from './data.js';
import { Technology, TechnologyCategory, TechnologyRegistry } from './types.js';
import { cloneFrozen } from '../../deep-freeze.js';

export const createTechnologyRegistry = (): TechnologyRegistry => {
  const byId = new Map(technologies.map((t) => [t.id, t]));

  return {
    getAll: (): Technology[] => cloneFrozen<Technology[]>(technologies),
    getById: (id: string): Technology | undefined => {
      const technology = byId.get(id);
      return technology ? cloneFrozen<Technology>(technology) : undefined;
    },
    getByCategory: (category: TechnologyCategory): Technology[] =>
      cloneFrozen<Technology[]>(
        technologies.filter((t) => t.category === category)
      ),
  };
};
