import { setLogLevel } from './logger.js';

export interface GlobalOptionsResult {
  argv: string[];
  providerOverride?: string;
  error?: string;
}

const PROVIDER_NAME_PATTERN = /^[A-Za-z][A-Za-z0-9-]*$/;

export const parseGlobalOptions = (argv: string[]): GlobalOptionsResult => {
  const remaining: string[] = [];
  let providerOverride: string | undefined;
  let index = 0;

  while (index < argv.length) {
    const argument = argv[index];
    if (argument === '--verbose') {
      setLogLevel('DEBUG');
      index += 1;
      continue;
    }
    if (argument === '--debug') {
      setLogLevel('TRACE');
      index += 1;
      continue;
    }

    let candidate: string | undefined;
    if (argument === '--provider') {
      candidate = argv[index + 1];
      index += 2;
    } else if (argument?.startsWith('--provider=')) {
      candidate = argument.slice('--provider='.length);
      index += 1;
    } else {
      remaining.push(...argv.slice(index));
      break;
    }

    if (!candidate || !PROVIDER_NAME_PATTERN.test(candidate)) {
      return {
        argv: remaining,
        error: 'The --provider option requires a valid provider name.',
      };
    }
    if (providerOverride !== undefined) {
      return {
        argv: remaining,
        error: 'The --provider option may only be specified once.',
      };
    }
    providerOverride = candidate.toLowerCase();
  }

  return {
    argv: remaining,
    ...(providerOverride === undefined ? {} : { providerOverride }),
  };
};
