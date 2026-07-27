import assert from 'node:assert';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { test } from 'node:test';

import { loadPackageMetadata } from '../../../src/infrastructure/config/packageMetadata.js';

test('package metadata resolves from the source tree', async () => {
  const sourceEntry = pathToFileURL(path.join(process.cwd(), 'src/index.ts')).href;
  const metadata = await loadPackageMetadata(sourceEntry);

  assert.deepStrictEqual(metadata, { name: 'orivox', version: '0.1.0' });
});

test('package metadata resolves from the emitted tree', async () => {
  const emittedEntry = pathToFileURL(
    path.join(process.cwd(), 'dist/src/index.js')
  ).href;
  const metadata = await loadPackageMetadata(emittedEntry);

  assert.deepStrictEqual(metadata, { name: 'orivox', version: '0.1.0' });
});
