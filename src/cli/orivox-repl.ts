import { statusCommand, type StatusResult } from '../application/commands/statusCommand.js';
import {
  RequirementsApplicationError,
  createRequirementsService,
  createRequirementsSessionService,
} from '../application/requirements/index.js';
import type { RequirementsSessionDependencies } from '../application/requirements/requirements-session.js';
import type { CommandContext } from '../application/commandContext.js';
import type { RequirementsAnalysis } from '../core/requirements/index.js';
import { startRequirementsRepl } from './requirements-repl.js';
import { showMenu, type MenuItem } from './menu.js';
import { c, print, printError } from './output.js';
import { showAnimatedIntro } from './animated-intro.js';
import { fitText, renderProgressWidget, renderRule, renderStatusBar, shouldUseAscii, terminalWidth, visibleLength } from './terminal-design.js';
import {
  renderQuestionsTerminal,
  renderRequirementsJson,
  renderRequirementsMarkdown,
  renderRequirementsTerminal,
} from './requirements-report.js';

const COMMANDS: readonly MenuItem[] = [
  { command: '/dashboard', label: 'Workspace Dashboard', description: 'Project, provider, and requirements overview', group: 'Workspace', icon: 'D' },
  { command: '/status', label: 'System Status', description: 'Workspace and provider readiness', group: 'Workspace', icon: 'S', shortcut: 'Ctrl+S' },
  { command: '/analyze', label: 'Analyze Requirements', description: 'Analyze a project description', group: 'Requirements', icon: 'A' },
  { command: '/session', label: 'Requirements Session', description: 'Guided discovery mode inside ORIVOX', group: 'Requirements', icon: 'R', shortcut: 'Ctrl+R' },
  { command: '/questions', label: 'Open Questions', description: 'Show unresolved clarification questions', group: 'Requirements', icon: 'Q' },
  { command: '/show', label: 'Show Analysis', description: 'Show saved requirements analysis', group: 'Requirements', icon: 'V' },
  { command: '/export json', label: 'Export JSON', description: 'Print analysis as JSON', group: 'Requirements', icon: 'J' },
  { command: '/export md', label: 'Export Markdown', description: 'Print analysis as Markdown', group: 'Requirements', icon: 'E' },
  { command: '/clear', label: 'Clear Analysis', description: 'Clear saved requirements analysis', group: 'Requirements', icon: 'C' },
  { command: '/exit', label: 'Exit ORIVOX', description: 'Close the interactive shell', group: 'System', icon: 'X' },
];

const PROMPT = `${c('cyan')}orivox>${c('reset')} `;

const STARTUP_LOGO = [
  '',
  '  ██████╗ ██████╗ ██╗██╗   ██╗ ██████╗ ██╗  ██╗',
  ' ██╔═══██╗██╔══██╗██║██║   ██║██╔═══██╗╚██╗██╔╝',
  ' ██║   ██║██████╔╝██║██║   ██║██║   ██║ ╚███╔╝ ',
  ' ██║   ██║██╔══██╗██║╚██╗ ██╔╝██║   ██║ ██╔██╗ ',
  ' ╚██████╔╝██║  ██║██║ ╚████╔╝ ╚██████╔╝██╔╝ ██╗',
  '  ╚═════╝ ╚═╝  ╚═╝╚═╝  ╚═══╝   ╚═════╝ ╚═╝  ╚═╝',
  '',
];

const createSvcDeps = (ctx: CommandContext): RequirementsSessionDependencies | null => {
  if (!ctx.requirementsAnalysisRepository || !ctx.requirementsSessionRepository) return null;
  let memory;
  try {
    memory = ctx.getBrain?.().memory;
  } catch {
    memory = undefined;
  }
  return {
    workspaceRepository: ctx.workspaceRepository,
    analysisRepository: ctx.requirementsAnalysisRepository,
    sessionRepository: ctx.requirementsSessionRepository,
    provider: ctx.provider,
    ...(memory === undefined ? {} : { memory }),
  };
};

const printAppError = (err: unknown): void => {
  if (err instanceof RequirementsApplicationError) {
    printError(err.message);
  } else {
    printError('An unexpected error occurred.');
  }
};

const providerLabel = (status: StatusResult): string => {
  const model = status.providerModel ? ` / ${status.providerModel}` : '';
  const state = status.providerReady ? 'configured' : 'fallback ready';
  return `${status.providerName}${model}, ${state}`;
};

export const renderArchitectStartup = (status: StatusResult, width = terminalWidth()): string[] => {
  const workspace = status.workspace.initialized ? status.workspace.name ?? 'ready' : 'setup required';
  return [
    ...(shouldUseAscii() ? ['', '  ORIVOX', ''] : STARTUP_LOGO),
    `${c('bold')}${c('cyan')}ORIVOX${c('reset')}  ${c('dim')}Software Architect Console${c('reset')}`,
    '',
    `Workspace   ${workspace}`,
    `Provider    ${providerLabel(status)}`,
    'Knowledge   loaded',
    'Phase       requirements',
    '',
    `Press ${c('bold')}/${c('reset')} for commands, ${c('bold')}Ctrl+P${c('reset')} for palette, or type a project description.`,
    '',
    renderRule(width),
    renderStatusBar([
      { label: 'workspace', value: workspace },
      { label: 'provider', value: status.providerName },
      { label: 'phase', value: 'requirements' },
    ], { width }),
    renderRule(width),
  ];
};

export const renderWorkspaceDashboard = (
  status: StatusResult,
  analysis: RequirementsAnalysis | null,
  width = terminalWidth()
): string[] => {
  const requirementsState = analysis === null ? 'not analyzed' : analysis.status;
  const openQuestions = analysis === null ? 'n/a' : String(analysis.clarificationQuestions.length);
  const confidence = analysis === null ? 'n/a' : analysis.confidence.toFixed(2);
  const requirementsLines = analysis === null
    ? [`  Status         ${requirementsState}`]
    : [
      `  Status         ${requirementsState}`,
      `  Open questions ${openQuestions}`,
      `  Confidence     ${confidence}`,
      `  Mode           ${analysis.mode}`,
    ];
  const nextAction = analysis === null
    ? 'Analyze Requirements or start Requirements Session.'
    : analysis.clarificationQuestions.length > 0
      ? 'Continue Requirements Session to resolve open questions.'
      : 'Save, export, or request architecture recommendations.';

  return [
    `${c('bold')}Workspace${c('reset')}`,
    `  Name           ${status.workspace.name ?? 'not initialized'}`,
    `  Path           ${fitText(status.workspace.path, Math.max(20, width - 17))}`,
    `  Status         ${status.workspace.initialized ? 'initialized' : 'not initialized'}`,
    `  Provider       ${providerLabel(status)}`,
    '',
    `${c('bold')}Requirements${c('reset')}`,
    ...requirementsLines,
    '',
    `${c('bold')}Next${c('reset')}`,
    `  ${nextAction}`,
    '',
    renderStatusBar([
      { label: 'workspace', value: status.workspace.initialized ? status.workspace.name ?? 'ready' : 'setup' },
      { label: 'requirements', value: requirementsState.toLocaleLowerCase('en-US') },
      { label: 'provider', value: status.providerName },
    ], { width }),
  ];
};

// ─── Palette ────────────────────────────────────────

const showCommandPalette = async (): Promise<string | null> => {
  const selected = await showMenu(COMMANDS, 'ORIVOX Architect', {
    clearOnFinish: true,
    prompt: PROMPT,
    queryPrefix: '/',
  });
  return selected?.command ?? null;
};

const clearPromptLine = (): void => {
  process.stdout.write('\r\x1b[2K');
};

// ─── Main REPL ──────────────────────────────────────

export const startOrivoxRepl = async (
  context: CommandContext
): Promise<number> => {
  const deps = createSvcDeps(context);
  if (!deps) {
    printError('Requirements runtime is not configured.');
    return 1;
  }

  const svc = createRequirementsService(deps);
  const startupStatus = await statusCommand(context);

  await showAnimatedIntro();

  print(renderArchitectStartup(startupStatus).join('\n'));

  let buffer = '';
  const hist: string[] = [];
  let histIdx = -1;
  let closed = false;
  const wasRaw = process.stdin.isRaw;

  const showPrompt = (): void => {
    const w = process.stdout.columns || 80;
    const full = `${PROMPT}${buffer}`;
    const clear = ' '.repeat(Math.max(0, w - visibleLength(full)));
    process.stdout.write(`\r${full}${clear}\r${full}`);
  };

  const openPalette = (): void => {
    clearPromptLine();
    process.stdin.removeListener('data', onMainData);
    Promise.resolve().then(async () => {
      const cmd = await showCommandPalette();
      process.stdin.on('data', onMainData);
      process.stdin.resume();
      if (cmd !== null) {
        process.stdout.write(`${c('dim')}→ ${cmd}${c('reset')}\n`);
        if (cmd !== '/menu') await handleLine(cmd);
      }
      showPrompt();
    }).catch(() => {});
  };

  const handleLine = async (line: string): Promise<void> => {
    const input = line.trim();
    if (!input) return;

    if (input.startsWith('/')) {
      const parts = input.split(/\s+/u);
      const cmd = parts[0] ?? '';
      const rest = parts.slice(1).join(' ');

      switch (cmd) {
        case '/help':
        case '/h': {
          const sel = await showCommandPalette();
          if (sel !== null) {
            process.stdout.write(`\n${c('dim')}→ ${sel}${c('reset')}\n`);
            if (sel !== '/menu') await handleLine(sel);
          }
          return;
        }
        case '/menu': {
          const sel = await showCommandPalette();
          if (sel !== null) {
            process.stdout.write(`\n${c('dim')}→ ${sel}${c('reset')}\n`);
            if (sel !== '/menu') await handleLine(sel);
          }
          return;
        }
        case '/quit':
        case '/exit':
        case '/q':
          closed = true;
          process.stdin.setRawMode(wasRaw);
          process.stdin.pause();
          return;
        case '/status':
        case '/s': {
          try {
            const s = await statusCommand(context);
            print(renderStatusBar([
              { label: 'workspace', value: s.ready ? 'initialized' : 'not initialized' },
              { label: 'provider', value: s.providerName },
              { label: 'ai', value: s.providerReady ? 'configured' : 'fallback' },
            ]));
          } catch (err) {
            printAppError(err instanceof Error ? err : undefined);
          }
          return;
        }
        case '/dashboard':
        case '/d': {
          try {
            const status = await statusCommand(context);
            let analysis: RequirementsAnalysis | null = null;
            try {
              analysis = await svc.showRequirements();
            } catch (error) {
              if (!(error instanceof RequirementsApplicationError) || error.code !== 'NOT_FOUND') throw error;
            }
            print(renderWorkspaceDashboard(status, analysis).join('\n'));
          } catch (err) { printAppError(err); }
          return;
        }
        case '/session': {
          process.stdin.removeListener('data', onMainData);
          try {
            await startRequirementsRepl(
              createRequirementsSessionService(deps),
              { mode: 'AI_ALLOWED' }
            );
          } catch (err) {
            printAppError(err);
          }
          if (!closed) {
            process.stdin.on('data', onMainData);
            process.stdin.setRawMode(true);
            process.stdin.resume();
          }
          return;
        }
        case '/show':
          try {
            print(renderRequirementsTerminal(await svc.showRequirements()).trimEnd());
          } catch (err) { printAppError(err); }
          return;
        case '/questions': {
          try {
            print(renderQuestionsTerminal(await svc.getRequirementsQuestions()).trimEnd());
          } catch (err) { printAppError(err); }
          return;
        }
        case '/export':
          if (rest === 'json') {
            try { print(renderRequirementsJson(await svc.showRequirements()).trimEnd()); }
            catch (err) { printAppError(err); }
          } else if (rest === 'md' || rest === 'markdown') {
            try { print(renderRequirementsMarkdown(await svc.showRequirements()).trimEnd()); }
            catch (err) { printAppError(err); }
          } else { printError('Usage: /export <json|md>'); }
          return;
        case '/clear':
          try {
            const existed = await svc.clearRequirements();
            print(existed ? 'Requirements analysis cleared.' : 'No analysis was stored.');
          } catch (err) { printAppError(err); }
          return;
        case '/analyze':
        case '/a': {
          if (!rest) { printError('Usage: /analyze "project description"'); return; }
          try {
            print(renderProgressWidget({
              title: 'Analyzing Requirements',
              currentStep: 'deterministic pipeline',
            }).join('\n'));
            const result = await svc.analyzeRequirements({ input: rest, deterministic: true, save: false });
            print(renderRequirementsTerminal(result.analysis, result.warnings).trimEnd());
          } catch (err) { printAppError(err); }
          return;
        }
        default:
          printError(`Unknown command: ${cmd}. Type / for palette.`);
      }
    } else {
      try {
        const result = await svc.analyzeRequirements({ input, deterministic: true, save: false });
        print(renderRequirementsTerminal(result.analysis, result.warnings).trimEnd());
      } catch (err) { printAppError(err); }
    }
  };

  let escSeq = '';

  const onMainData = (chunk: Buffer): void => {
    for (const byte of chunk) {
      const ch = String.fromCharCode(byte);

      // Escape sequence started
      if (byte === 0x1b) {
        escSeq = '\x1b';
        continue;
      }

      // Building an escape sequence
      if (escSeq !== '') {
        escSeq += ch;
        // CSI introducer [ is not the final byte
        if (escSeq === '\x1b[') continue;
        // CSI sequences end with a byte in the range @–~
        if (byte >= 0x40 && byte <= 0x7e) {
          if (escSeq === '\x1b[A') { // Up
            if (hist.length > 0) {
              if (histIdx === -1) histIdx = hist.length - 1;
              else if (histIdx > 0) histIdx -= 1;
              buffer = hist[histIdx] ?? '';
            }
            escSeq = '';
            showPrompt();
            continue;
          }
          if (escSeq === '\x1b[B') { // Down
            if (histIdx >= 0) {
              histIdx += 1;
              if (histIdx >= hist.length) { histIdx = -1; buffer = ''; }
              else buffer = hist[histIdx] ?? '';
            }
            escSeq = '';
            showPrompt();
            continue;
          }
          escSeq = '';
          continue;
        }
        // Still waiting for the rest of the sequence
        continue;
      }

      escSeq = '';

      if (byte === 0x03) { // Ctrl+C
        process.stdout.write('\n');
        closed = true;
        process.stdin.setRawMode(wasRaw);
        process.stdin.pause();
        return;
      }

      if (byte === 0x10) { // Ctrl+P
        openPalette();
        return;
      }

      if (byte === 0x0d || byte === 0x0a) { // Enter
        process.stdout.write('\n');
        const line = buffer;
        buffer = '';
        if (line.trim()) {
          hist.push(line.trim());
          histIdx = -1;
        }
        Promise.resolve().then(async () => {
          process.stdin.removeListener('data', onMainData);
          await handleLine(line);
          if (!closed) {
            process.stdin.on('data', onMainData);
            showPrompt();
          }
        }).catch(() => {});
        return;
      }

      if (byte === 0x7f || byte === 0x08) { // Backspace
        buffer = buffer.slice(0, -1);
        showPrompt();
        continue;
      }

      if (byte >= 0x20 && byte <= 0x7e) { // Printable
        const ch = String.fromCharCode(byte);

        if (buffer.length === 0 && ch === '/') {
          openPalette();
          return;
        }

        buffer += ch;
        showPrompt();
        continue;
      }
    }
  };

  // Start raw mode
  process.stdin.setRawMode(true);
  process.stdin.resume();
  process.stdin.on('data', onMainData);
  showPrompt();

  return new Promise<number>((resolve) => {
    const checkClosed = setInterval(() => {
      if (closed) {
        clearInterval(checkClosed);
        resolve(0);
      }
    }, 100);
  });
};
