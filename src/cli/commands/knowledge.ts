import { getKnowledgeSummary } from '../../application/architecture/get-knowledge.js';
import { CommandContext } from '../../application/commandContext.js';
import { c, print, section, bullet, printError } from '../output.js';

export const executeKnowledge = async (
  context: CommandContext
): Promise<number> => {
  try {
    if (!context.getBrain) {
      printError(`${c('red')}✗${c('reset')}  Brain runtime is not configured.`);
      return 1;
    }
    const summary = await getKnowledgeSummary(context.getBrain().knowledge);

    section(`${c('cyan')}ORIVOX Architecture Knowledge Engine${c('reset')}`);
    bullet('Architecture principles', String(summary.principles));
    bullet('Design patterns', String(summary.patterns));
    bullet('Architecture styles', String(summary.styles));
    bullet('Architecture standards', String(summary.standards));
    bullet('Quality attributes', String(summary.qualityAttributes));
    bullet('Technologies', String(summary.technologies));
    bullet('Decision rules', String(summary.rules));
    bullet('Scoring dimensions', summary.dimensions.join(', '));
    bullet('Permanent records', String(summary.permanentRecords));
    bullet('Permanent relationships', String(summary.permanentRelationships));
    bullet('Installed packages', String(summary.installedPackages));
    bullet(
      'Taxonomy coverage',
      `${summary.coveredUnits}/${summary.definedUnits} (${summary.coveragePercentage}%)`
    );
    print();
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    printError(`${c('red')}✗${c('reset')}  Failed to retrieve knowledge summary: ${message}`);
    return 1;
  }
};
