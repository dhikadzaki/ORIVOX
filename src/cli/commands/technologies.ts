import { getTechnologies } from '../../application/architecture/get-technologies.js';
import { c, print, section, bullet, listItem } from '../output.js';

export const executeTechnologies = async (): Promise<void> => {
  const technologies = await getTechnologies();

  section(`${c('cyan')}Technologies${c('reset')}`);
  for (const tech of technologies) {
    print(`${c('bold')}${tech.name}${c('reset')} [${tech.category}]`);
    listItem(tech.description);
    bullet('Strengths', tech.strengths.join('; '));
    bullet('Weaknesses', tech.weaknesses.join('; '));
    bullet('Use cases', tech.useCases.join('; '));
    bullet('Scalability', tech.scalability);
    bullet('Learning curve', tech.learningCurve);
    bullet('Operational complexity', tech.operationalComplexity);
    print();
  }
};
