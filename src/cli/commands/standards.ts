import { getStandards } from '../../application/architecture/get-standards.js';
import { c, print, section, bullet, listItem, printError } from '../output.js';

export const executeStandards = async (): Promise<number> => {
  try {
    const standards = await getStandards();

    section(`${c('cyan')}Architecture Standards${c('reset')}`);
    for (const standard of standards) {
      print(`${c('bold')}${standard.name}${c('reset')}`);
      listItem(standard.description);
      bullet('Purpose', standard.purpose);
      bullet('Scope', standard.scope);
      print();
    }
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    printError(`${c('red')}✗${c('reset')}  Failed to retrieve standards: ${message}`);
    return 1;
  }
};
