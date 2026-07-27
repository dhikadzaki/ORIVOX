import { getStandards } from '../../application/architecture/get-standards.js';
import { c, print, section, bullet, listItem } from '../output.js';

export const executeStandards = async (): Promise<void> => {
  const standards = await getStandards();

  section(`${c('cyan')}Architecture Standards${c('reset')}`);
  for (const standard of standards) {
    print(`${c('bold')}${standard.name}${c('reset')}`);
    listItem(standard.description);
    bullet('Purpose', standard.purpose);
    bullet('Scope', standard.scope);
    print();
  }
};
