import { styles } from './data.js';
import { ArchitectureStyle, StyleRegistry } from './types.js';
import { cloneFrozen } from '../../deep-freeze.js';

export const createStyleRegistry = (): StyleRegistry => {
  const byId = new Map(styles.map((s) => [s.id, s]));

  return {
    getAll: (): ArchitectureStyle[] => cloneFrozen<ArchitectureStyle[]>(styles),
    getById: (id: string): ArchitectureStyle | undefined => {
      const style = byId.get(id);
      return style ? cloneFrozen<ArchitectureStyle>(style) : undefined;
    },
  };
};
