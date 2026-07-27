import { getPrinciples } from '../../application/architecture/get-principles.js';
import { c, print, section, bullet, listItem } from '../output.js';

export const executePrinciples = async (): Promise<void> => {
  const principles = await getPrinciples();

  section(`${c('cyan')}Architecture Principles${c('reset')}`);
  for (const principle of principles) {
    print(`${c('bold')}${principle.name}${c('reset')} (${principle.id})`);
    bullet('Purpose', principle.purpose);
    bullet('When to use', principle.whenToUse.join('; '));
    listItem(principle.description);
    print();
  }
};
