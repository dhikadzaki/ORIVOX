import {
  createQualityRegistry,
  QualityAttribute,
} from '../../core/architecture/index.js';

export const getQualityAttributes = async (): Promise<QualityAttribute[]> => {
  return createQualityRegistry().getAll();
};
