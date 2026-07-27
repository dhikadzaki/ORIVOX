import { getQualityAttributes } from '../../application/architecture/get-quality.js';
import { c, print, section, bullet, listItem, printError } from '../output.js';

export const executeQuality = async (): Promise<number> => {
  try {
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
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    printError(`${c('red')}✗${c('reset')}  Failed to retrieve quality attributes: ${message}`);
    return 1;
  }
};
