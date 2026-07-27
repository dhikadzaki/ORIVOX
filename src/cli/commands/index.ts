import { CommandContext } from '../../application/commandContext.js';
import { commandCatalog } from '../../application/commands/helpCommand.js';
import { print, printError } from '../output.js';
import { executeArchitect } from './architect.js';
import { executeDefault } from './default.js';
import { executeDoctor } from './doctor.js';
import { executeHelp } from './help.js';
import { executeIdentity } from './identity.js';
import { executeInit } from './init.js';
import { executeKnowledge } from './knowledge.js';
import { executePatterns } from './patterns.js';
import { executePrinciples } from './principles.js';
import { executeQuality } from './quality.js';
import { executeScope } from './scope.js';
import { executeStandards } from './standards.js';
import { executeStatus } from './status.js';
import { executeStyles } from './styles.js';
import { executeTechnologies } from './technologies.js';

export const COMMAND_NAMES = Object.freeze(
  commandCatalog.flatMap((entry) =>
    entry.command ? [entry.command] : []
  )
);

const argumentFreeCommands = new Set([
  'help',
  '--help',
  '-h',
  'version',
  '--version',
  '-v',
  'status',
  'identity',
  'knowledge',
  'principles',
  'patterns',
  'styles',
  'standards',
  'technologies',
  'quality',
]);

export const run = async (
  argv: string[],
  context: CommandContext
): Promise<number> => {
  const [commandName, ...args] = argv;

  if (
    commandName &&
    argumentFreeCommands.has(commandName) &&
    args.length > 0
  ) {
    printError(
      `Unexpected argument${args.length === 1 ? '' : 's'} for '${commandName}': ${args.join(', ')}`
    );
    return 2;
  }

  switch (commandName) {
    case 'help':
    case '--help':
    case '-h':
      await executeHelp();
      return 0;
    case 'version':
    case '--version':
    case '-v':
      print(context.version);
      return 0;
    case 'status':
      await executeStatus(args, context);
      return 0;
    case 'doctor':
      return executeDoctor(args, context);
    case 'identity':
      await executeIdentity();
      return 0;
    case 'init':
      return executeInit(args, context);
    case 'scope':
      return executeScope(args);
    case 'knowledge':
      await executeKnowledge(context);
      return 0;
    case 'principles':
      await executePrinciples();
      return 0;
    case 'patterns':
      await executePatterns();
      return 0;
    case 'styles':
      await executeStyles();
      return 0;
    case 'standards':
      await executeStandards();
      return 0;
    case 'technologies':
      await executeTechnologies();
      return 0;
    case 'quality':
      await executeQuality();
      return 0;
    case 'architect':
      return executeArchitect(args);
    case undefined:
    case '':
      await executeDefault(args, context);
      return 0;
    default:
      printError(`Unknown command: ${commandName}`);
      printError('Run `orivox help` to list available commands.');
      return 2;
  }
};
