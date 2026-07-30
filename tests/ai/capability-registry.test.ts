import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  DEFAULT_CAPABILITY_CONTRACTS,
  createInMemoryCapabilityContractRegistry,
} from '../../src/ai/capabilities/index.js';

describe('capability contract registry', () => {
  it('lists default capability contracts deterministically without adapter functions', () => {
    const registry = createInMemoryCapabilityContractRegistry();
    const contracts = registry.list();
    const ids = contracts.map((contract) => contract.capabilityId);

    assert.deepEqual(ids, [...ids].sort((left, right) => left.localeCompare(right)));
    assert.equal(contracts.some((contract) => typeof contract.metadata.adapter === 'string'), false);
    assert.equal(JSON.stringify(contracts).includes('function'), false);
    assert.ok(contracts.some((contract) => contract.capabilityId === 'capability.shell.execute'));
  });

  it('rejects duplicate capability contracts', () => {
    const existing = DEFAULT_CAPABILITY_CONTRACTS[0];
    assert.ok(existing);
    const registry = createInMemoryCapabilityContractRegistry(Object.freeze([existing]));

    const duplicate = registry.register(existing);

    assert.equal(duplicate.ok, false);
    assert.ok(duplicate.errors.some((error) => error.code === 'CAPABILITY_CONTRACT_DUPLICATE'));
  });
});
