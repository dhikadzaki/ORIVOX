import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import { validateDurableSerialization, validateWorkflowDefinition } from '../../src/ai/durable-execution/index.js';
import { sampleWorkflowDefinition } from './durable-execution-test-helpers.js';

const readTypeScriptSource = (directory: string): string => readdirSync(directory, { withFileTypes: true })
  .flatMap((entry): string[] => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return [readTypeScriptSource(path)];
    if (entry.isFile() && entry.name.endsWith('.ts')) return [readFileSync(path, 'utf8')];
    return [];
  })
  .join('\n');

describe('durable execution security and architecture boundary', () => {
  it('rejects unsafe workflow data and circular serialized values', () => {
    const circular: Record<string, unknown> = {};
    circular.self = circular;

    assert.equal(validateDurableSerialization(Object.freeze({ rawPrompt: 'do not store this' })).valid, false);
    assert.equal(validateDurableSerialization(circular).valid, false);
    assert.equal(validateDurableSerialization(Object.freeze({ safeSummary: 'safe', count: 1 })).valid, true);
  });

  it('validates workflow definitions without accepting missing dependencies', () => {
    const workflow = sampleWorkflowDefinition();
    const invalid = Object.freeze({
      ...workflow,
      steps: Object.freeze([
        Object.freeze({ stepId: 'lonely', title: 'Lonely step', dependsOn: Object.freeze(['missing']), sideEffect: false, metadata: Object.freeze({}) }),
      ]),
    });

    assert.equal(validateWorkflowDefinition(workflow).valid, true);
    assert.equal(validateWorkflowDefinition(invalid).valid, false);
  });

  it('does not import providers, exporters, shell, network, transport, or nondeterministic runtime calls', () => {
    const source = readTypeScriptSource(join(process.cwd(), 'src/ai/durable-execution'));

    assert.equal(/from ['"][^'"]*(?:provider|exporter|transport|websocket|sse|http|auth|database|broker|socket|child_process|node:fs|node:net|node:http|node:https)[^'"]*['"]/iu.test(source), false);
    assert.equal(/\b(?:fetch|WebSocket|EventSource)\s*\(|exec\s*\(|spawn\s*\(|Date\.now\s*\(|Math\.random\s*\(|randomUUID\s*\(|new Date\s*\(/u.test(source), false);
  });
});
