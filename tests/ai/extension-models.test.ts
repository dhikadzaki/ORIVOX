import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  EXTENSION_CAPABILITIES,
  EXTENSION_HOOK_NAMES,
  EXTENSION_PERMISSIONS,
  EXTENSION_STATUSES,
  EXTENSION_TYPES,
  deterministicExtensionId,
  deterministicExtensionInvocationId,
  isExtensionMetadata,
} from '../../src/ai/extensions/index.js';

describe('extension models', () => {
  it('defines stable model values and deterministic identifiers', () => {
    assert.deepEqual(EXTENSION_TYPES, Object.freeze(['internal', 'first_party', 'development', 'test']));
    assert.equal(EXTENSION_STATUSES.includes('enabled'), true);
    assert.equal(EXTENSION_CAPABILITIES.includes('read_session_summary'), true);
    assert.equal(EXTENSION_PERMISSIONS.includes('session.read.safe'), true);
    assert.equal(EXTENSION_HOOK_NAMES.includes('architecture.annotation.requested'), true);
    assert.equal(deterministicExtensionId('ORIVOX', 'Architecture Linter'), 'extension.orivox.architecture-linter');
    assert.equal(
      deterministicExtensionInvocationId('extension.orivox.architecture-linter', 'report.ready', 1),
      'extension.invocation.extension-orivox-architecture-linter.report-ready.000001',
    );
  });

  it('accepts shallow primitive metadata only', () => {
    assert.equal(isExtensionMetadata(Object.freeze({ safe: true, count: 1, label: 'ok' })), true);
    assert.equal(isExtensionMetadata(Object.freeze({ nested: Object.freeze({ unsafe: true }) })), false);
    assert.equal(isExtensionMetadata(Object.freeze({ list: Object.freeze(['unsafe']) })), false);
  });
});
