import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { filterMenuItems, renderMenuFrame, resolveMenuWidth } from '../../src/cli/menu.js';
import type { MenuItem } from '../../src/cli/menu.js';

const items: readonly MenuItem[] = [
  { command: '/analyze', label: 'Analyze Requirements', description: 'Analyze a project description', group: 'Requirements', icon: 'A' },
  { command: '/session', label: 'Requirements Session', description: 'Guided discovery mode inside ORIVOX', group: 'Requirements', icon: 'R' },
  { command: '/exit', label: 'Exit ORIVOX', description: 'Close the interactive shell', group: 'System', icon: 'X' },
  { command: '/status', label: 'System Status', description: 'Workspace and provider readiness', group: 'Workspace', icon: 'S' },
];

describe('modern CLI menu renderer', () => {
  it('renders an attached command palette deterministically', () => {
    const rendered = renderMenuFrame(items, 'ORIVOX Architect', {
      cursor: 2,
      filter: '',
      width: 64,
      maximumItems: 8,
    });

    assert.equal(rendered.filteredItems.length, 4);
    assert.equal(rendered.cursor, 2);
    assert.match(rendered.lines[0] ?? '', /^─/u);
    assert.match(rendered.lines.join('\n'), /REQUIREMENTS/u);
    assert.match(rendered.lines.join('\n'), /\/session/u);
    assert.match(rendered.lines.join('\n'), /\/exit/u);
    assert.doesNotMatch(rendered.lines.join('\n'), /[📋📦⚙⌘×✓↩]/u);
    assert.match(rendered.lines.at(-1) ?? '', /Search \/.*Enter run/u);
    assert.doesNotMatch(rendered.lines.join('\n'), /╭|╰|│/u);
  });

  it('filters by command label and description', () => {
    const filtered = filterMenuItems(items, 'provider');
    assert.deepEqual(filtered.map((item) => item.command), ['/status']);
  });

  it('supports fuzzy command prefix matching', () => {
    const filtered = filterMenuItems(items, '/ana');
    assert.equal(filtered[0]?.command, '/analyze');
  });

  it('uses most of the available terminal width', () => {
    assert.equal(resolveMenuWidth(80), 68);
    assert.equal(resolveMenuWidth(120), 102);
    assert.equal(resolveMenuWidth(160), 136);
  });

  it('shows an empty state for unmatched searches', () => {
    const rendered = renderMenuFrame(items, 'ORIVOX Architect', {
      filter: 'missing-command',
      width: 64,
    });

    assert.equal(rendered.filteredItems.length, 0);
    assert.match(rendered.lines.join('\n'), /No matching commands/u);
  });

  it('uses ASCII-safe separators and markers when requested', () => {
    const previous = process.env.ORIVOX_ASCII_UI;
    process.env.ORIVOX_ASCII_UI = '1';
    try {
      const rendered = renderMenuFrame(items, 'ORIVOX Architect', {
        cursor: 1,
        width: 64,
      }).lines.join('\n');

      assert.match(rendered, /^-/u);
      assert.match(rendered, /> \/session/u);
      assert.doesNotMatch(rendered, /\[[A-Z]\]/u);
      assert.doesNotMatch(rendered, /[╭╮╰╯│─›…↑↓]/u);
    } finally {
      if (previous === undefined) delete process.env.ORIVOX_ASCII_UI;
      else process.env.ORIVOX_ASCII_UI = previous;
    }
  });
});
