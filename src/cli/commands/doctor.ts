import { CommandContext } from '../../application/commandContext.js';
import { doctorCommand } from '../../application/commands/doctorCommand.js';
import { printHealthReport } from '../health-report.js';
import { printError } from '../output.js';

export const executeDoctor = async (
  args: string[],
  context: CommandContext
): Promise<number> => {
  const unknown = args.filter((arg) => arg !== '--repair');
  if (unknown.length > 0) {
    printError(`Unknown doctor option: ${unknown.join(', ')}`);
    printError('Usage: orivox doctor [--repair]');
    return 2;
  }

  const report = await doctorCommand(context, args.includes('--repair'));
  printHealthReport(report, 'ORIVOX Doctor');
  return report.status === 'FAIL' ? 1 : 0;
};
