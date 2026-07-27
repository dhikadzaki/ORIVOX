import { ArchitectureConstraints } from '../../core/architecture/index.js';
import { recommendArchitecture } from '../../application/architecture/recommend-architecture.js';
import { c, print, section, bullet, printError, listItem } from '../output.js';

const flagMapping: Record<string, keyof ArchitectureConstraints> = {
  'team-size': 'teamSize',
  teamSize: 'teamSize',
  team: 'teamSize',
  'domain-complexity': 'domainComplexity',
  domainComplexity: 'domainComplexity',
  domain: 'domainComplexity',
  'deployment-unit': 'deploymentUnit',
  deploymentUnit: 'deploymentUnit',
  deployment: 'deploymentUnit',
  throughput: 'throughput',
  'communication-style': 'communicationStyle',
  communicationStyle: 'communicationStyle',
  communication: 'communicationStyle',
  coupling: 'coupling',
  latency: 'latency',
  'domain-boundaries': 'domainBoundaries',
  domainBoundaries: 'domainBoundaries',
  boundaries: 'domainBoundaries',
};

const parseConstraints = (
  args: string[]
): { constraints: ArchitectureConstraints; goal?: string; errors: string[] } => {
  const constraints: ArchitectureConstraints = {};
  const goals: string[] = [];
  const errors: string[] = [];

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg.startsWith('--')) {
      const raw = arg.slice(2);
      const separatorIndex = raw.indexOf('=');
      const key = separatorIndex === -1 ? raw : raw.slice(0, separatorIndex);
      const mappedKey = flagMapping[key];
      if (!mappedKey) {
        errors.push(`Unknown flag '--${key}'.`);
        continue;
      }
      const value =
        separatorIndex === -1 ? args[index + 1] : raw.slice(separatorIndex + 1);
      if (!value || value.startsWith('--')) {
        errors.push(`Flag '--${key}' requires a value.`);
        continue;
      }
      if (separatorIndex === -1) index += 1;
      if (constraints[mappedKey] !== undefined) {
        errors.push(`Constraint '${String(mappedKey)}' was provided more than once.`);
        continue;
      }
      constraints[mappedKey] = value as never;
    } else {
      goals.push(arg);
    }
  }

  return { constraints, goal: goals.join(' ') || undefined, errors };
};

const executeRecommend = async (args: string[]): Promise<number> => {
  const { constraints, goal, errors } = parseConstraints(args);

  if (errors.length > 0) {
    errors.forEach((error) => printError(`${c('red')}✗${c('reset')}  ${error}`));
    return 2;
  }

  const provided = Object.values(constraints).filter(Boolean).length;
  if (provided === 0) {
    printError(`${c('yellow')}⚠${c('reset')}  No constraints provided.`);
    printError('Usage: orivox architect recommend --team-size=small --domain=small --deployment=single');
    printError('Flags: --team-size, --domain, --deployment, --throughput, --communication-style, --coupling, --latency, --domain-boundaries');
    return 2;
  }

  try {
    const result = await recommendArchitecture({ constraints, goal });
    const top = result.scores.find((s) => s.styleId === result.recommendedStyleId);

    section(`${c('cyan')}Architecture Recommendation${c('reset')}`);
    bullet('Goal', goal ?? 'not specified');
    bullet('Recommended style', result.recommendedStyleId);
    bullet('Confidence', `${result.confidence}%`);
    bullet('Reasoning', result.reasoning);

    if (result.ruleMatches.length > 0) {
      section('Matched rules');
      for (const match of result.ruleMatches) {
        listItem(`${match.description} → ${match.recommendedStyleId} (${match.score})`);
      }
    }

    if (top) {
      section('Dimensional scores');
      for (const dimension of top.dimensions) {
        bullet(dimension.name, String(dimension.score));
      }
    }

    if (result.alternativeStyleIds.length > 0) {
      section('Alternative styles');
      for (const id of result.alternativeStyleIds) {
        listItem(id);
      }
    }

    section('Tradeoffs');
    for (const tradeoff of result.tradeoffs) {
      listItem(tradeoff);
    }

    print();
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    printError(`${c('red')}✗${c('reset')}  ${message}`);
    return 2;
  }
};

export const executeArchitect = async (args: string[]): Promise<number> => {
  const [subcommand, ...subArgs] = args;

  if (subcommand === '--help' || subcommand === '-h' || subcommand === undefined || subcommand === '') {
    print(`${c('bold')}Usage:${c('reset')} orivox architect recommend [flags]`);
    print();
    print('Recommend an architecture style using deterministic rules.');
    print();
    print(`${c('bold')}Flags:${c('reset')}`);
    print('  --team-size=<size>         small, medium, large');
    print('  --domain=<complexity>      small, medium, large');
    print('  --deployment=<unit>        single, distributed');
    print('  --throughput=<level>       low, medium, high');
    print('  --communication-style=<s>  sync, async');
    print('  --coupling=<level>         loose, tight');
    print('  --latency=<level>          low, medium, high');
    print('  --domain-boundaries=<b>    clear, emerging');
    return 0;
  }

  switch (subcommand) {
    case 'recommend':
      return executeRecommend(subArgs);
    default:
      printError(`${c('yellow')}⚠${c('reset')}  Unknown subcommand: ${subcommand}`);
      printError('Usage: orivox architect recommend [flags]');
      return 2;
  }
};

export { parseConstraints };
