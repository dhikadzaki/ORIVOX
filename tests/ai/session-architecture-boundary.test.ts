import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import { createStartedSession } from './session-test-helpers.js';

const readTypeScriptSource = (directory: string): string => readdirSync(directory, { withFileTypes: true })
  .flatMap((entry): string[] => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return [readTypeScriptSource(path)];
    if (entry.isFile() && entry.name.endsWith('.ts')) return [readFileSync(path, 'utf8')];
    return [];
  })
  .join('\n');

describe('session architecture boundary', () => {
  it('does not import provider, exporter, transport, auth, database, broker, or extension runtime modules', () => {
    const source = readTypeScriptSource(join(process.cwd(), 'src/ai/sessions'));

    assert.equal(/from ['"][^'"]*(?:provider|orchestrator|extension|exporter|transport|websocket|sse|http|auth|database|broker|socket)[^'"]*['"]/iu.test(source), false);
    assert.equal(/\b(?:fetch|WebSocket|EventSource)\s*\(|createServer\s*\(|listen\s*\(|Date\.now\s*\(|Math\.random\s*\(|randomUUID\s*\(|new Date\s*\(/u.test(source), false);
  });

  it('treats governance block labels as informational session references only', () => {
    const { service, sessionId } = createStartedSession({ sessionId: 'session.boundary.000001' });

    assert.equal(service.bindGovernance(sessionId, {
      governanceId: 'gov-blocked',
      executionId: 'exec-1',
      decision: 'block',
      status: 'blocked',
      safeSummary: 'Governance block label available.',
    }).ok, true);
    assert.equal(service.bindExecution(sessionId, { executionId: 'exec-after-block', safeSummary: 'Execution reference available.' }).ok, true);
    assert.equal(service.getSessionSnapshot(sessionId).snapshot?.status, 'active');
  });
});
