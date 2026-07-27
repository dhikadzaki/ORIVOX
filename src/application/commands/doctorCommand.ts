import { CommandContext } from '../commandContext.js';
import {
  HealthReport,
  summarizeHealth,
} from '../health/system-patrol.js';

export const doctorCommand = async (
  context: CommandContext,
  repair = false
): Promise<HealthReport> => {
  if (context.patrol) {
    return context.patrol.inspect({ mode: 'doctor', repair });
  }

  const checks = [
    {
      id: 'configuration' as const,
      label: 'Configuration',
      status: 'FAIL' as const,
      message: 'System patrol is not configured.',
      action: 'Create the command context through the ORIVOX executable.',
    },
  ];
  return {
    generatedAt: new Date().toISOString(),
    mode: 'doctor',
    status: summarizeHealth(checks),
    checks,
  };
};
