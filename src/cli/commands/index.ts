import { CommandContext } from '../../application/commandContext.js';
import { commandCatalog } from '../../application/commands/helpCommand.js';
import { print, printError } from '../output.js';
import { parseLogFlags } from '../logger.js';
import { formatUserError } from '../user-error.js';
import { executeArchitect } from './architect.js';
import { executeArchitectureProject } from './architecture-project.js';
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
import { executeRequirements } from './requirements.js';
import { executeFederation } from './federation.js';
import { executeMission } from './mission.js';
import { executeConstitution } from './constitution.js';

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
  // Requirements accepts natural-language input; do not strip flag-like words
  // after the command name. Leading global log flags are parsed by main().
  const remainingArgs = argv[0] === 'requirements' ? argv : parseLogFlags(argv);
  const [commandName, ...args] = remainingArgs;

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
    case 'requirements':
      return executeRequirements(args, context);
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
    case 'architecture':
      return executeArchitectureProject(args, context);
    case 'architect':
      return executeArchitect(args);
    case 'federation':
      return executeFederation(args);
    case 'mission':
      return executeMission(args, context.cwd);
    case 'constitution':
      return executeConstitution(args);
    case undefined:
    case '':
      return executeDefault(args, context);
    default:
      const error = formatUserError({
        problem: `Unknown command: ${commandName}`,
        cause: `'${commandName}' is not a recognized ORIVOX command.`,
        solution: 'Run `orivox help` to list available commands.',
      });
      printError(error);
      return 2;
  }
};
