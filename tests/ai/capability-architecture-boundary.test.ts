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

describe('capability permission engine architecture boundary', () => {
  it('does not import provider, tool adapter, shell, network, auth, database, broker, extension, or orchestrator runtime', () => {
    const source = readTypeScriptSource(join(process.cwd(), 'src/ai/capabilities'));

    assert.equal(/from ['"][^'"]*(?:provider|orchestrator|extension|exporter|websocket|sse|http|auth|database|broker|socket|child_process|node:fs|node:net|node:http|node:https|mcp)[^'"]*['"]/iu.test(source), false);
    assert.equal(/\b(?:eval|Function|fetch|WebSocket|EventSource|createServer|listen|exec|spawn|Date\.now|Math\.random|randomUUID|new Date)\s*\(/u.test(source), false);
  });
});
