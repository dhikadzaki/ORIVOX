import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  ARCHITECT_THEME,
  renderFrame,
  renderProgressWidget,
  renderStatusBar,
  resolveTerminalLayout,
  terminalWidth,
} from '../../src/cli/terminal-design.js';

describe('terminal design system', () => {
  it('exposes stable theme tokens', () => {
    assert.equal(ARCHITECT_THEME.name, 'Architect Dark');
    assert.equal(typeof ARCHITECT_THEME.brand, 'string');
    assert.equal(typeof ARCHITECT_THEME.accent, 'string');
  });

  it('renders unicode and ASCII frames', () => {
    const unicode = renderFrame(['Workspace ready'], { title: 'ORIVOX', width: 40, ascii: false });
    const ascii = renderFrame(['Workspace ready'], { title: 'ORIVOX', width: 40, ascii: true });

    assert.match(unicode[0] ?? '', /^╭/u);
    assert.match(ascii[0] ?? '', /^\+/u);
    assert.match(ascii.join('\n'), /Workspace ready/u);
  });

  it('classifies responsive terminal layouts', () => {
    assert.equal(resolveTerminalLayout(50), 'compact');
    assert.equal(resolveTerminalLayout(80), 'standard');
    assert.equal(resolveTerminalLayout(140), 'wide');
  });

  it('uses fallback width when TTY columns are invalid', () => {
    const descriptor = Object.getOwnPropertyDescriptor(process.stdout, 'columns');
    Object.defineProperty(process.stdout, 'columns', { configurable: true, value: 0 });
    try {
      assert.equal(terminalWidth(80), 80);
    } finally {
      if (descriptor === undefined) delete (process.stdout as { columns?: number }).columns;
      else Object.defineProperty(process.stdout, 'columns', descriptor);
    }
  });

  it('renders compact status bars and progress widgets', () => {
    const status = renderStatusBar([
      { label: 'workspace', value: 'ready' },
      { label: 'ai', value: 'noop' },
    ], { width: 80 });
    const progress = renderProgressWidget({
      title: 'Analyzing',
      currentStep: 'validation',
      percent: 50,
      width: 48,
      ascii: true,
    });

    assert.doesNotMatch(status, /ORIVOX/u);
    assert.match(status, /workspace ready/u);
    assert.match(progress.join('\n'), /50%/u);
    assert.match(progress.join('\n'), /#/u);
    assert.doesNotMatch(progress.join('\n'), /^\+/u);
  });
});
