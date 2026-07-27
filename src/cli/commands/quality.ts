import { getQualityAttributes } from '../../application/architecture/get-quality.js';
import { c, print, section, bullet, listItem } from '../output.js';

export const executeQuality = async (): Promise<void> => {
  const attributes = await getQualityAttributes();

  section(`${c('cyan')}Quality Attributes${c('reset')}`);
  for (const attribute of attributes) {
    print(`${c('bold')}${attribute.name}${c('reset')}`);
    listItem(attribute.definition);
    bullet('Measurement', attribute.measurement);
    bullet('Tradeoffs', attribute.tradeoffs.join('; '));
    bullet('Recommendations', attribute.recommendations.join('; '));
    print();
  }
};
