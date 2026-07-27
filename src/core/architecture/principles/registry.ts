import { principles } from './data.js';
import { ArchitecturePrinciple, PrincipleRegistry } from './types.js';
import { cloneFrozen } from '../../deep-freeze.js';

export const createPrincipleRegistry = (): PrincipleRegistry => {
  const byId = new Map(principles.map((p) => [p.id, p]));

  return {
    getAll: (): ArchitecturePrinciple[] =>
      cloneFrozen<ArchitecturePrinciple[]>(principles),
    getById: (id: string): ArchitecturePrinciple | undefined => {
      const principle = byId.get(id);
      return principle ? cloneFrozen<ArchitecturePrinciple>(principle) : undefined;
    },
    findByName: (name: string): ArchitecturePrinciple | undefined => {
      const principle = principles.find(
        (p) => p.name.toLowerCase() === name.toLowerCase() || p.id === name
      );
      return principle ? cloneFrozen<ArchitecturePrinciple>(principle) : undefined;
    },
  };
};
