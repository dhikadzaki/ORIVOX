import { CommandContext } from '../../application/commandContext.js';
import {
  getProviderStatus,
  listProviders,
  testProviderConnection,
} from '../../application/commands/providerCommand.js';
import { bullet, listItem, print, printError, section, statusLine } from '../output.js';

const printConfiguration = (
  configuration: ReturnType<typeof getProviderStatus>['configuration'],
  connectivity: string
): void => {
  bullet('Selected provider', configuration.name);
  bullet('Selection source', configuration.source);
  bullet('Model', configuration.model ?? 'not configured');
  if (configuration.endpoint) bullet('Endpoint', configuration.endpoint);
  bullet('Request timeout', `${configuration.timeoutMs} ms`);
  bullet(
    'Retry policy',
    `${configuration.retry.maxAttempts} attempt(s), ${configuration.retry.baseDelayMs} ms base delay`
  );
  bullet(
    'Credentials',
    configuration.credentialRequired
      ? configuration.credentialPresent
        ? `${configuration.credentialEnv ?? 'environment'} present`
        : `${configuration.credentialEnv ?? 'environment'} missing`
      : 'not required'
  );
  bullet('Connectivity', connectivity);
  statusLine(
    'Provider configured',
    configuration.configured ? 'yes' : 'no',
    configuration.configured
  );
  for (const issue of configuration.issues) listItem(issue);
};

export const executeProvider = async (
  args: string[],
  context: CommandContext
): Promise<number> => {
  const [subcommand, ...extra] = args;
  if (!subcommand || !['list', 'status', 'test'].includes(subcommand) || extra.length > 0) {
    printError('Usage: orivox provider <list|status|test>');
    return 2;
  }

  if (subcommand === 'list') {
    section('Reasoning Providers');
    for (const provider of listProviders(context)) {
      listItem(
        `${provider.name}${provider.selected ? ' (selected)' : ''}: ${provider.description}`
      );
    }
    print();
    return 0;
  }

  if (subcommand === 'status') {
    const status = getProviderStatus(context);
    section('Provider Status');
    printConfiguration(status.configuration, status.connectivity);
    print();
    return 0;
  }

  const tested = await testProviderConnection(context);
  section('Provider Connectivity Test');
  printConfiguration(tested.configuration, tested.connectivity);
  statusLine('Connectivity test', tested.message, tested.success);
  if (tested.error) bullet('Error classification', tested.error.code);
  print();
  return tested.success ? 0 : 1;
};
