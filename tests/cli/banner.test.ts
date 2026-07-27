import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import process from 'node:process';

import { showBanner } from '../../src/cli/banner.js';

describe('showBanner', () => {
  let captured = '';
  const originalWrite = process.stdout.write.bind(process.stdout);

  beforeEach(() => {
    captured = '';
    process.stdout.write = (chunk: string | Uint8Array): boolean => {
      captured += String(chunk);
      return true;
    };
  });

  afterEach(() => {
    process.stdout.write = originalWrite;
  });

  it('renders the role, version, and status', () => {
    showBanner({ version: '0.2.0', status: 'Ready', ready: true });

    assert(captured.includes('Software Architect'));
    assert(captured.includes('0.2.0'));
    assert(captured.includes('Ready'));
    assert(captured.includes('ORIVOX') === false);
    assert(captured.length > 0);
  });

  it('uses a warning status when not ready', () => {
    showBanner({ version: '0.1.0', status: 'Offline', ready: false });

    assert(captured.includes('Offline'));
  });
});
