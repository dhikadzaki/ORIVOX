export interface UserError {
  problem: string;
  cause: string;
  solution: string;
  reference?: string;
}

export const formatUserError = (error: UserError): string => {
  const lines = [
    `${error.problem}`,
    `  Cause: ${error.cause}`,
    `  Solution: ${error.solution}`,
  ];
  if (error.reference) {
    lines.push(`  Reference: ${error.reference}`);
  }
  return lines.join('\n');
};

export const userErrors = {
  workspaceNotInitialized: (dir: string): UserError => ({
    problem: 'ORIVOX workspace is not initialized.',
    cause: `No valid workspace configuration found at ${dir}/.orivox/workspace.json.`,
    solution: 'Run `orivox init` or `orivox doctor --repair` to create a workspace.',
    reference: 'docs/system-health.md',
  }),
  workspaceAlreadyExists: (): UserError => ({
    problem: 'ORIVOX workspace already exists.',
    cause: 'A workspace configuration file already exists in this directory.',
    solution: 'Use a different directory or remove the existing .orivox directory to reinitialize.',
  }),
  invalidCommand: (command: string): UserError => ({
    problem: `Unknown command: ${command}`,
    cause: `'${command}' is not a recognized ORIVOX command.`,
    solution: 'Run `orivox help` to list available commands.',
  }),
  invalidArgument: (command: string, args: string): UserError => ({
    problem: `Unexpected arguments for '${command}': ${args}`,
    cause: `'${command}' does not accept additional arguments.`,
    solution: `Run \`orivox help\` to see correct usage for '${command}'.`,
  }),
  missingArgument: (command: string, example: string): UserError => ({
    problem: `Missing required argument for '${command}'.`,
    cause: 'The command requires an argument that was not provided.',
    solution: `Example: ${example}`,
  }),
  brainNotConfigured: (): UserError => ({
    problem: 'Brain runtime is not configured.',
    cause: 'The ORIVOX Brain was not initialized during startup.',
    solution: 'Ensure the application is started through the ORIVOX executable.',
  }),
  providerNotAvailable: (name: string): UserError => ({
    problem: `Reasoning provider '${name}' is not available.`,
    cause: 'The provider is not configured or is unavailable.',
    solution: 'Configure a reasoning provider when provider-backed analysis is required. Deterministic features remain available.',
  }),
  architectureInvalid: (errors: string[]): UserError => ({
    problem: 'Architecture recommendation request is invalid.',
    cause: errors.join('; '),
    solution: 'Check the constraint values and try again. Run `orivox architect recommend --help` for details.',
    reference: 'docs/brain/knowledge-indexing.md',
  }),
};
