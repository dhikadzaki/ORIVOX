import { standards } from './data.js';
import { ArchitectureStandard, StandardRegistry } from './types.js';
import { cloneFrozen } from '../../deep-freeze.js';

export const createStandardRegistry = (): StandardRegistry => {
  const byId = new Map(standards.map((s) => [s.id, s]));

  return {
    getAll: (): ArchitectureStandard[] =>
      cloneFrozen<ArchitectureStandard[]>(standards),
    getById: (id: string): ArchitectureStandard | undefined => {
      const standard = byId.get(id);
      return standard ? cloneFrozen<ArchitectureStandard>(standard) : undefined;
    },
  };
};
