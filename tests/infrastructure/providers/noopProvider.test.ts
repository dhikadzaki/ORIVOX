import assert from 'node:assert';
import { describe, it } from 'node:test';

import { ProviderUnavailableError } from '../../../src/core/reasoning/engine.js';
import { createNoopProvider } from '../../../src/infrastructure/providers/noopProvider.js';

describe('noop provider', () => {
  it('reports unavailable health explicitly', async () => {
    const provider = createNoopProvider();

    assert.strictEqual(provider.isAvailable(), false);
    assert.deepStrictEqual(await provider.healthCheck?.(), {
      available: false,
      message: 'No external reasoning provider is configured.',
    });
  });

  it('rejects analysis instead of returning a successful-looking response', async () => {
    const provider = createNoopProvider();

    await assert.rejects(
      provider.analyze({ task: 'test', context: '' }),
      ProviderUnavailableError
    );
  });
});
