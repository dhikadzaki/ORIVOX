import {
  createTechnologyRegistry,
  Technology,
} from '../../core/architecture/index.js';

export const getTechnologies = async (): Promise<Technology[]> => {
  return createTechnologyRegistry().getAll();
};
