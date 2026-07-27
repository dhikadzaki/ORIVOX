import { getPatterns } from '../../application/architecture/get-patterns.js';
import { c, print, section, bullet, listItem } from '../output.js';

export const executePatterns = async (): Promise<void> => {
  const patterns = await getPatterns();

  section(`${c('cyan')}Design Patterns${c('reset')}`);
  for (const pattern of patterns) {
    print(`${c('bold')}${pattern.name}${c('reset')} [${pattern.category}]`);
    listItem(pattern.description);
    bullet('Intent', pattern.intent);
    bullet('Examples', pattern.examples.join('; '));
    print();
  }
};
