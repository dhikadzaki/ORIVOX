import { getPatterns } from '../../application/architecture/get-patterns.js';
import { c, print, section, bullet, listItem, printError } from '../output.js';

export const executePatterns = async (): Promise<number> => {
  try {
    const patterns = await getPatterns();

    section(`${c('cyan')}Design Patterns${c('reset')}`);
    for (const pattern of patterns) {
      print(`${c('bold')}${pattern.name}${c('reset')} [${pattern.category}]`);
      listItem(pattern.description);
      bullet('Intent', pattern.intent);
      bullet('Examples', pattern.examples.join('; '));
      print();
    }
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    printError(`${c('red')}✗${c('reset')}  Failed to retrieve patterns: ${message}`);
    return 1;
  }
};
