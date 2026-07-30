import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { renderArchitectStartup, renderWorkspaceDashboard } from '../../src/cli/orivox-repl.js';
import type { StatusResult } from '../../src/application/commands/statusCommand.js';

const status: StatusResult = {
  version: '0.1.0',
  cwd: '/workspace/payment-platform',
  workspace: {
    initialized: true,
    name: 'payment-platform',
    path: '/workspace/payment-platform',
  },
  providerName: 'noop',
  providerReady: false,
  providerSource: 'default',
  providerConnectivity: 'not-tested',
  ready: true,
};

describe('ORIVOX interactive renderers', () => {
  it('renders startup as a compact workspace entry', () => {
    const output = renderArchitectStartup(status, 80).join('\n');

    assert.match(output, /Software Architect Console/u);
    assert.match(output, /Workspace/u);
    assert.match(output, /Provider/u);
    assert.match(output, /Ctrl\+P/u);
    assert.match(output, /workspace payment-platform/u);
    assert.match(output, /██████/u);
  });

  it('renders dashboard without a saved analysis', () => {
    const output = renderWorkspaceDashboard(status, null, 80).join('\n');

    assert.match(output, /Workspace/u);
    assert.match(output, /Requirements/u);
    assert.match(output, /not analyzed/u);
    assert.match(output, /Next/u);
    assert.doesNotMatch(output, /╭|╰|│/u);
  });
});
