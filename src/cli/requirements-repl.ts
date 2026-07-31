import { createInterface } from 'node:readline';

import {
  RequirementsApplicationError,
  type RequirementsSessionService,
} from '../application/requirements/index.js';
import type {
  RequirementsAnalysis,
  RequirementsSession,
  RequirementsSessionMode,
} from '../core/requirements/index.js';
import { showMenu, type MenuItem } from './menu.js';
import { c, print, printError } from './output.js';
import { renderRule } from './terminal-design.js';
import {
  renderQuestionsTerminal,
  renderRequirementsJson,
  renderRequirementsMarkdown,
  renderRequirementsTerminal,
  renderSessionStatus,
} from './requirements-report.js';

const SESSION_MENU: readonly MenuItem[] = [
  { command: '/status', label: 'Session status', description: 'Show turns and open questions', group: 'Session', icon: 'S' },
  { command: '/questions', label: 'Open questions', description: 'Show unresolved clarification questions', group: 'Session', icon: 'Q' },
  { command: '/save', label: 'Save analysis', description: 'Publish the current analysis', group: 'Actions', icon: 'V' },
  { command: '/export markdown', label: 'Export Markdown', description: 'Print the current analysis as Markdown', group: 'Actions', icon: 'M' },
  { command: '/export json', label: 'Export JSON', description: 'Print the current analysis as JSON', group: 'Actions', icon: 'J' },
  { command: '/undo', label: 'Undo last turn', description: 'Restore the previous analysis snapshot', group: 'Actions', icon: 'U' },
  { command: '/clear yes', label: 'Reset session', description: 'Delete session turns and start again', group: 'Danger Zone', icon: 'C' },
  { command: '/quit', label: 'Exit session', description: 'Keep session state for later resume', group: 'System', icon: 'X' },
];

const SESSION_HELP = [
  '/                  Open the interactive action menu',
  '/menu              Open the interactive action menu',
  '/status            Show session status',
  '/questions         Show unresolved questions',
  '/save              Save the current canonical analysis',
  '/export json       Print current analysis as JSON',
  '/export markdown   Print current analysis as Markdown',
  '/undo              Undo the last description or answer',
  '/clear yes         Delete the current session and start over',
  '/quit              Exit; session turns remain persisted',
].join('\n');

const printSessionPanel = (session: RequirementsSession): void => {
  const lines: string[] = [];

  if (session.currentAnalysis === null) {
    lines.push('ORIVOX: Requirements discovery is ready. Describe the software project to begin.');
  } else {
    const question = currentQuestion(session);
    lines.push(`Status: ${session.currentAnalysis.status} | open questions ${session.pendingQuestionIds.length} | confidence ${session.currentAnalysis.confidence.toFixed(2)}`);
    if (question !== null) {
      lines.push(`Next: ${question}`);
    } else {
      lines.push('Next: save, export, undo, or open the menu');
    }
  }

  lines.push('Mode requirements | prompt orivox> | type / for actions');
  print(lines.join('\n'));
};

const loadOrStartSession = async (
  service: RequirementsSessionService,
  mode: RequirementsSessionMode
): Promise<RequirementsSession> => {
  try {
    const existing = await service.resume();
    if (existing.mode === mode || existing.turns.length > 0) return existing;
    await service.clear();
  } catch (error) {
    if (
      !(error instanceof RequirementsApplicationError) ||
      error.code !== 'NOT_FOUND'
    ) {
      throw error;
    }
  }
  return service.start({ mode });
};

const currentQuestion = (session: RequirementsSession): string | null => {
  const questionId = session.pendingQuestionIds[0];
  if (!questionId || session.currentAnalysis === null) return null;
  return (
    session.currentAnalysis.clarificationQuestions.find(
      (question) => question.id === questionId
    )?.value ?? null
  );
};

const printNextAction = (session: RequirementsSession): void => {
  printSessionPanel(session);
};

const renderCurrent = (
  analysis: RequirementsAnalysis | null,
  format: 'json' | 'markdown'
): string => {
  if (analysis === null) throw new RequirementsApplicationError('NOT_FOUND');
  return format === 'json'
    ? renderRequirementsJson(analysis)
    : renderRequirementsMarkdown(analysis);
};

export interface RequirementsReplOptions {
  mode: RequirementsSessionMode;
}

export const startRequirementsRepl = async (
  service: RequirementsSessionService,
  options: RequirementsReplOptions
): Promise<number> => {
  let session = await loadOrStartSession(service, options.mode);
  print();
  print(`${c('bold')}${c('cyan')}ORIVOX${c('reset')} ${c('dim')}Requirements mode inside orivox>${c('reset')}`);
  print(renderRule());
  print(renderSessionStatus(session));
  print(`${c('dim')}Type /help for commands. Session turns are saved automatically.${c('reset')}`);
  printNextAction(session);

  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: process.stdout.isTTY === true,
    prompt: `${c('cyan')}orivox>${c('reset')} `,
    history: session.turns.map((turn) => turn.input).reverse(),
    historySize: 100,
    removeHistoryDuplicates: true,
  });
  let closed = false;
  let processing = Promise.resolve();

  const executeSlashCommand = async (input: string): Promise<void> => {
    const [command, argument] = input.trim().split(/\s+/, 2);
    switch (command) {
      case '/help':
        print(SESSION_HELP);
        return;
      case '/':
      case '/menu': {
        rl.pause();
        const selected = await showMenu(SESSION_MENU, 'Requirements Session', {
          prompt: `${c('cyan')}orivox>${c('reset')} `,
          queryPrefix: '/',
        });
        rl.resume();
        if (selected !== null) await executeSlashCommand(selected.command);
        return;
      }
      case '/status':
        print(renderSessionStatus(session));
        return;
      case '/questions':
        print(
          renderQuestionsTerminal(
            session.currentAnalysis?.clarificationQuestions ?? []
          ).trimEnd()
        );
        return;
      case '/save': {
        const saved = await service.saveCurrentAnalysis();
        session = saved.session;
        print(`Saved requirements analysis ${saved.analysis.id}.`);
        saved.warnings.forEach((warning) => printError(`Warning: ${warning}`));
        return;
      }
      case '/export':
        if (argument !== 'json' && argument !== 'markdown') {
          printError('Usage: /export <json|markdown>');
          return;
        }
        print(renderCurrent(session.currentAnalysis, argument).trimEnd());
        return;
      case '/undo':
        session = await service.undo();
        print('Last session turn was removed.');
        printNextAction(session);
        return;
      case '/clear':
        if (argument !== 'yes') {
          printError('Use `/clear yes` to reset the persisted session.');
          return;
        }
        await service.clear();
        session = await service.start({ mode: options.mode });
        print('Requirements session cleared.');
        printNextAction(session);
        return;
      case '/quit':
      case '/exit':
        if (
          session.currentAnalysis !== null &&
          session.savedAnalysisId !== session.currentAnalysis.id
        ) {
          print('Session saved for resume; current analysis was not published with /save.');
        }
        closed = true;
        rl.close();
        return;
      default:
        printError(`Unknown session command: ${command ?? ''}`);
        printError('Type /help to list session commands.');
    }
  };

  const handleInput = async (rawInput: string): Promise<void> => {
    const input = rawInput.trim();
    if (!input) return;
    if (input.startsWith('/')) {
      await executeSlashCommand(input);
      return;
    }
    if (session.currentAnalysis === null) {
      const result = await service.submitDescription({ input });
      session = result.session;
      print(renderRequirementsTerminal(result.analysis, result.warnings).trimEnd());
      printNextAction(session);
      return;
    }
    if (session.pendingQuestionIds.length > 0) {
      const result = await service.submitAnswer({ input });
      session = result.session;
      print(renderRequirementsTerminal(result.analysis, result.warnings).trimEnd());
      printNextAction(session);
      return;
    }
    printError('The analysis has no open questions. Use /save, /undo, or /clear yes.');
  };

  return new Promise<number>((resolve) => {
    rl.on('line', (input) => {
      processing = processing
        .then(() => handleInput(input))
        .catch((error: unknown) => {
          const message =
            error instanceof RequirementsApplicationError
              ? error.message
              : 'The requirements session could not process that input.';
          printError(message);
        })
        .finally(() => {
          if (!closed && process.stdout.isTTY === true) {
            rl.prompt();
          }
        });
    });
    rl.on('SIGINT', () => {
      print();
      closed = true;
      rl.close();
    });
    rl.on('close', () => {
      closed = true;
      void processing.finally(() => resolve(0));
    });
    rl.prompt();
  });
};
