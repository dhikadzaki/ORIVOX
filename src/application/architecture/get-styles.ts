import {
  ArchitectureStyle,
  createStyleRegistry,
} from '../../core/architecture/index.js';

export const getStyles = async (): Promise<ArchitectureStyle[]> => {
  return createStyleRegistry().getAll();
};
