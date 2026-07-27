import {
  ArchitecturePrinciple,
  createPrincipleRegistry,
} from '../../core/architecture/index.js';

export const getPrinciples = async (): Promise<ArchitecturePrinciple[]> => {
  return createPrincipleRegistry().getAll();
};
