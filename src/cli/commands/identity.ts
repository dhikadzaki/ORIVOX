import { getIdentity } from '../../application/identity/get-identity.js';
import { c, bullet, listItem, print, section, printError } from '../output.js';

export const executeIdentity = async (): Promise<number> => {
  try {
    const identity = await getIdentity();

    section(`${c('cyan')}${identity.name}${c('reset')} — ${identity.role}`);
    bullet('Mission', identity.mission);
    print();

    section('Core responsibilities');
    for (const responsibility of identity.responsibilities) {
      listItem(responsibility.text);
    }

    section('Principles');
    identity.principles.forEach((principle, index) => {
      bullet(String(index + 1), principle.text);
    });

    section('Supported scope');
    for (const category of identity.supportedCategories) {
      listItem(category);
    }

    section('Unsupported scope');
    for (const category of identity.unsupportedCategories) {
      listItem(category);
    }

    section('Boundaries');
    for (const boundary of identity.boundaries) {
      listItem(boundary);
    }

    print();
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    printError(`${c('red')}✗${c('reset')}  Failed to retrieve identity: ${message}`);
    return 1;
  }
};
