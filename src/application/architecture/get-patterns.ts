import {
  createPatternRegistry,
  DesignPattern,
} from '../../core/architecture/index.js';

export const getPatterns = async (): Promise<DesignPattern[]> => {
  return createPatternRegistry().getAll();
};
