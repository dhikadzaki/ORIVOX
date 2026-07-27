import { getStyles } from '../../application/architecture/get-styles.js';
import { c, print, section, bullet, listItem, printError } from '../output.js';

export const executeStyles = async (): Promise<number> => {
  try {
    const styles = await getStyles();

    section(`${c('cyan')}Architecture Styles${c('reset')}`);
    for (const style of styles) {
      print(`${c('bold')}${style.name}${c('reset')}`);
      listItem(style.overview);
      bullet('Complexity', style.complexity);
      bullet('Maintainability', style.maintainability);
      bullet('Scalability', style.scalability);
      bullet('Team size', style.recommendedTeamSize);
      listItem(`Use cases: ${style.typicalUseCases.join(', ')}`);
      print();
    }
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    printError(`${c('red')}✗${c('reset')}  Failed to retrieve styles: ${message}`);
    return 1;
  }
};
