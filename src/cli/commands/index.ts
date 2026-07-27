import { CommandContext } from '../../application/commandContext.js';
import { commandCatalog } from '../../application/commands/helpCommand.js';
import { print, printError, c } from '../output.js';
import { parseLogFlags } from '../logger.js';
import { formatUserError } from '../user-error.js';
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
import { executeProvider } from './provider.js';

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
  const remainingArgs = parseLogFlags(argv);
  const [rawCommandName, ...args] = remainingArgs;
  const commandName = rawCommandName?.toLowerCase();

  if (
    commandName &&
    argumentFreeCommands.has(commandName) &&
    args.length > 0 &&
    !args.includes('--help') &&
    !args.includes('-h')
  ) {
    const error = formatUserError({
      problem: `Unexpected arguments for '${commandName}'.`,
      cause: args.join(', '),
      solution: `Run \`orivox help\` to see correct usage for '${commandName}'.`,
    });
    printError(error);
    return 2;
  }

  if (
    commandName &&
    argumentFreeCommands.has(commandName) &&
    (args.includes('--help') || args.includes('-h'))
  ) {
    print(`${c('bold')}${commandName}${c('reset')} does not accept additional arguments.`);
    print(`Run ${c('bold')}orivox help${c('reset')} for a list of available commands.`);
    return 0;
  }

  switch (commandName) {
    case 'help':
    case '--help':
    case '-h':
      return executeHelp();
    case 'version':
    case '--version':
    case '-v':
      print(context.version);
      return 0;
    case 'status':
      return executeStatus(args, context);
    case 'doctor':
      return executeDoctor(args, context);
    case 'provider':
      return executeProvider(args, context);
    case 'identity':
      return executeIdentity();
    case 'init':
      return executeInit(args, context);
    case 'scope':
      return executeScope(args);
    case 'knowledge':
      return executeKnowledge(context);
    case 'principles':
      return executePrinciples();
    case 'patterns':
      return executePatterns();
    case 'styles':
      return executeStyles();
    case 'standards':
      return executeStandards();
    case 'technologies':
      return executeTechnologies();
    case 'quality':
      return executeQuality();
    case 'architect':
      return executeArchitect(args);
    case undefined:
    case '':
      return executeDefault(args, context);
    default:
      const error = formatUserError({
        problem: `Unknown command: ${commandName}`,
        cause: `'${rawCommandName}' is not a recognized ORIVOX command.`,
        solution: 'Run `orivox help` to list available commands.',
      });
      printError(error);
      return 2;
  }
};
