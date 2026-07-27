import { getKnowledgeSummary } from '../../application/architecture/get-knowledge.js';
import { CommandContext } from '../../application/commandContext.js';
import { c, print, section, bullet } from '../output.js';

export const executeKnowledge = async (
  context: CommandContext
): Promise<void> => {
  if (!context.getBrain) {
    throw new Error('Brain runtime is not configured.');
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
};
