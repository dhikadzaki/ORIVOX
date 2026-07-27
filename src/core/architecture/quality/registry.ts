import { qualityAttributes } from './data.js';
import { QualityAttribute, QualityRegistry } from './types.js';
import { cloneFrozen } from '../../deep-freeze.js';

export const createQualityRegistry = (): QualityRegistry => {
  const byId = new Map(qualityAttributes.map((q) => [q.id, q]));

  return {
    getAll: (): QualityAttribute[] =>
      cloneFrozen<QualityAttribute[]>(qualityAttributes),
    getById: (id: string): QualityAttribute | undefined => {
      const qualityAttribute = byId.get(id);
      return qualityAttribute
        ? cloneFrozen<QualityAttribute>(qualityAttribute)
        : undefined;
    },
  };
};
