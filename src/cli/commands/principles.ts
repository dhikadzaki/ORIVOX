import { getPrinciples } from '../../application/architecture/get-principles.js';
import { c, print, section, bullet, listItem, printError } from '../output.js';

export const executePrinciples = async (): Promise<number> => {
  try {
    const principles = await getPrinciples();

    section(`${c('cyan')}Architecture Principles${c('reset')}`);
    for (const principle of principles) {
      print(`${c('bold')}${principle.name}${c('reset')} (${principle.id})`);
      bullet('Purpose', principle.purpose);
      bullet('When to use', principle.whenToUse.join('; '));
      listItem(principle.description);
      print();
    }
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    printError(`${c('red')}✗${c('reset')}  Failed to retrieve principles: ${message}`);
    return 1;
  }
};
