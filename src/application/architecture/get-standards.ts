import {
  ArchitectureStandard,
  createStandardRegistry,
} from '../../core/architecture/index.js';

export const getStandards = async (): Promise<ArchitectureStandard[]> => {
  return createStandardRegistry().getAll();
};
