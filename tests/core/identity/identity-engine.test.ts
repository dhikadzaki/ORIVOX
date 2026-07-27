import { test } from 'node:test';
import assert from 'node:assert';

import {
  createIdentityEngine,
  identityProfile,
} from '../../../src/core/identity/index.js';

test('identity engine returns canonical name and role', () => {
  const engine = createIdentityEngine();
  const identity = engine.getIdentity();

  assert.strictEqual(identity.name, 'ORIVOX');
  assert.strictEqual(identity.role, 'Software Architect');
});

test('identity engine returns a mission', () => {
  const engine = createIdentityEngine();
  const identity = engine.getIdentity();

  assert(identity.mission.length > 0);
  assert(identity.mission.includes('architecture'));
});

test('identity engine returns core responsibilities', () => {
  const engine = createIdentityEngine();
  const identity = engine.getIdentity();

  assert(identity.responsibilities.length > 0);
  assert(
    identity.responsibilities.some((r) =>
      r.text.toLowerCase().includes('design software architecture')
    )
  );
});

test('identity engine returns principles', () => {
  const engine = createIdentityEngine();
  const identity = engine.getIdentity();

  assert(identity.principles.length > 0);
  assert(
    identity.principles.some((p) =>
      p.text.includes('Architecture before implementation')
    )
  );
});

test('identity engine returns supported and unsupported categories', () => {
  const engine = createIdentityEngine();
  const identity = engine.getIdentity();

  assert(identity.supportedCategories.includes('software architecture'));
  assert(identity.unsupportedCategories.includes('general entertainment'));
});

test('identity engine returns boundaries', () => {
  const engine = createIdentityEngine();
  const identity = engine.getIdentity();

  assert(identity.boundaries.length > 0);
  assert(
    identity.boundaries.some((b) =>
      b.includes('not a general-purpose chatbot')
    )
  );
});

test('identity engine does not require an AI provider', () => {
  const engine = createIdentityEngine();
  assert.strictEqual(typeof engine.getIdentity, 'function');
  assert.strictEqual(typeof engine.evaluateScope, 'function');
});

test('identity engine returns defensive deep copies of the default profile', () => {
  const engine = createIdentityEngine();
  const identity = engine.getIdentity();
  const expected = structuredClone(identity);

  identity.name = 'Mutated';
  identity.responsibilities[0].text = 'Mutated';
  identity.principles.push({ id: 'mutated', text: 'Mutated' });
  identity.supportedCategories.length = 0;

  assert.deepStrictEqual(engine.getIdentity(), expected);
});

test('exported canonical identity data is deeply frozen', () => {
  assert(Object.isFrozen(identityProfile));
  assert(Object.isFrozen(identityProfile.responsibilities));
  assert(Object.isFrozen(identityProfile.responsibilities[0]));
  assert.throws(
    () =>
      (
        identityProfile.responsibilities as unknown as Array<{
          id: string;
          text: string;
        }>
      ).push({ id: 'mutated', text: 'Mutated' }),
    TypeError
  );
});
