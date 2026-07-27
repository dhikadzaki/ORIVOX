import { evaluateScope } from '../../application/identity/evaluate-scope.js';
import { c, print, section, printError, bullet } from '../output.js';

export const executeScope = async (args: string[]): Promise<number> => {
  const request = args.join(' ').trim();

  if (request.length === 0) {
    printError(`${c('yellow')}⚠${c('reset')}  Please provide a request to evaluate.`);
    printError('Example: orivox scope "Design a REST API for inventory management"');
    return 2;
  }

  const result = await evaluateScope(request);

  const classificationColor =
    result.classification === 'SUPPORTED'
      ? c('green')
      : result.classification === 'UNSUPPORTED'
        ? c('red')
        : c('yellow');

  section('Scope evaluation');
  bullet('Request', result.request);
  print(`${c('bold')}Classification:${c('reset')} ${classificationColor}${result.classification}${c('reset')}`);
  bullet('Confidence', result.confidence);
  bullet('Score', String(result.score));
  bullet('Reason', result.reason);

  if (result.matchedIndicators.length > 0) {
    const indicators = result.matchedIndicators
      .map((i) => `${i.term} (${i.weight > 0 ? '+' : ''}${i.weight})`)
      .join(', ');
    bullet('Matched indicators', indicators);
  }

  print();
  return 0;
};
