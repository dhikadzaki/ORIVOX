import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

const readTypeScriptSource = (directory: string): string => readdirSync(directory, { withFileTypes: true })
  .flatMap((entry): string[] => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return [readTypeScriptSource(path)];
    if (entry.isFile() && entry.name.endsWith('.ts')) return [readFileSync(path, 'utf8')];
    return [];
  })
  .join('\n');

describe('evaluation architecture boundary', () => {
  it('does not import provider, model, network, shell, filesystem, database, broker, or adapter runtime', () => {
    const source = readTypeScriptSource(join(process.cwd(), 'src/ai/evaluation'));

    assert.equal(/from ['"][^'"]*(?:provider|openai|ollama|orchestrator|extension|exporter|websocket|sse|http|auth|database|broker|socket|child_process|node:fs|node:net|node:http|node:https|mcp)[^'"]*['"]/iu.test(source), false);
    assert.equal(/\b(?:eval|Function|fetch|WebSocket|EventSource|createServer|listen|exec|spawn|Date\.now|Math\.random|randomUUID|new Date)\s*\(/u.test(source), false);
  });
});
