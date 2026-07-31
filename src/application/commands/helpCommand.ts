import { cloneFrozen, deepFreeze } from '../../core/deep-freeze.js';

export interface CommandHelp {
  command?: string;
  name: string;
  description: string;
  usage?: string;
}

export const commandCatalog = deepFreeze<CommandHelp[]>([
      {
        name: 'orivox',
        description: 'Display the startup banner and basic readiness status.',
      },
      {
        command: 'help',
        name: 'orivox help',
        description: 'Display available commands.',
      },
      {
        command: 'version',
        name: 'orivox version',
        description: 'Display the installed ORIVOX version.',
      },
      {
        command: 'status',
        name: 'orivox status',
        description: 'Display version, workspace, configuration, and readiness.',
      },
      {
        command: 'doctor',
        name: 'orivox doctor [--repair]',
        description: 'Run full system diagnostics and optional safe recovery.',
      },
      {
        command: 'provider',
        name: 'orivox provider <list|status|test>',
        description: 'List, inspect, or explicitly test reasoning providers.',
      },
      {
        command: 'identity',
        name: 'orivox identity',
        description: 'Explain what ORIVOX is and its scope.',
      },
      {
        command: 'init',
        name: 'orivox init',
        usage: '[workspace-name]',
        description: 'Initialize an Orivox workspace in the current directory.',
      },
      {
        command: 'scope',
        name: 'orivox scope "<request>"',
        description: 'Evaluate whether a request is within ORIVOX scope.',
      },
      {
        command: 'requirements',
        name: 'orivox requirements <analyze|show|questions|export|clear|session>',
        description: 'Analyze, refine, persist, and export project requirements.',
      },
      {
        command: 'knowledge',
        name: 'orivox knowledge',
        description: 'Show the Architecture Knowledge Engine summary.',
      },
      {
        command: 'principles',
        name: 'orivox principles',
        description: 'List architecture principles.',
      },
      {
        command: 'patterns',
        name: 'orivox patterns',
        description: 'List design patterns.',
      },
      {
        command: 'styles',
        name: 'orivox styles',
        description: 'List architecture styles.',
      },
      {
        command: 'standards',
        name: 'orivox standards',
        description: 'List architecture standards.',
      },
      {
        command: 'technologies',
        name: 'orivox technologies',
        description: 'List technologies in the registry.',
      },
      {
        command: 'quality',
        name: 'orivox quality',
        description: 'List quality attributes.',
      },
      {
        command: 'architect',
        name: 'orivox architect recommend [flags]',
        description: 'Recommend an architecture style using deterministic rules.',
      },
      {
        command: 'architecture',
        name: 'orivox architecture project <create|list|get|complete>',
        description: 'Manage architecture intelligence projects.',
      },
      {
        command: 'federation',
        name: 'orivox federation <status>',
        description: 'Display federation status and manage federated services.',
      },
      {
        command: 'mission',
        name: 'orivox mission <create|inspect|status|objectives|risks>',
        description: 'Manage missions and strategic intelligence (Phase 4.8).',
      },
      {
        command: 'constitution',
        name: 'orivox constitution <inspect|articles|health|simulate>',
        description: 'Constitutional governance and institutional assurance (Phase 4.9).',
      },
]);

export const helpCommand = async (): Promise<{ commands: CommandHelp[] }> => {
  return { commands: cloneFrozen<CommandHelp[]>(commandCatalog) };
};
