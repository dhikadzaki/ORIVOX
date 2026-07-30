import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  createProductOperationsService,
  createProductId,
  createServiceId,
  type Product,
} from '../../../src/core/operations/index.js';

const T0 = '2026-01-01T00:00:00.000Z';
const T1 = '2026-01-01T00:01:00.000Z';
const T2 = '2026-01-01T00:02:00.000Z';

describe('Product Operations Foundation (4.6A)', () => {
  it('creates and manages products', () => {
    const svc = createProductOperationsService();

    const created = svc.createProduct('ORIVOX Platform', 'Autonomous architecture platform', T0);
    assert.equal(created.ok, true);
    assert.equal(created.value?.productId, createProductId('ORIVOX Platform'));
    assert.equal(created.value?.status, 'active');

    const duplicate = svc.createProduct('ORIVOX Platform', 'Duplicate', T0);
    assert.equal(duplicate.ok, false);
    assert.equal(duplicate.errors[0]?.code, 'PRODUCT_DUPLICATE');

    const invalid = svc.createProduct('', 'Empty', T0);
    assert.equal(invalid.ok, false);

    const productId = created.value!.productId;
    const updated = svc.updateProduct(productId, { description: 'Updated description' }, T1);
    assert.equal(updated.ok, true);
    assert.equal(updated.value?.description, 'Updated description');

    const read = svc.getProduct(productId);
    assert.equal(read.ok, true);
    assert.equal(read.value?.name, 'ORIVOX Platform');

    svc.createProduct('Second Product', 'Second', T0);
    const all = svc.listProducts();
    assert.equal(all.ok, true);
    assert.equal(all.values.length, 2);

    const mutated = svc.getProduct(productId).value as Product;
    (mutated as { name: string }).name = 'Hacked';
    assert.equal(svc.getProduct(productId).value?.name, 'ORIVOX Platform');
  });

  it('creates and manages versions with release refs', () => {
    const svc = createProductOperationsService();
    svc.createProduct('Test Product', 'Test', T0);
    const productId = createProductId('Test Product');

    const v1 = svc.createVersion(productId, '1.0.0', 'Initial release', T0);
    assert.equal(v1.ok, true);
    assert.equal(v1.value?.status, 'planned');

    const released = svc.releaseVersion(v1.value!.versionId, {
      releaseId: 'eng-rel-001',
      version: '1.0.0',
      deployedAt: T1,
      environment: 'production',
    }, T1);
    assert.equal(released.ok, true);
    assert.equal(released.value?.status, 'active');
    assert.equal(released.value?.releaseRefs.length, 1);

    const versions = svc.listVersions(productId);
    assert.equal(versions.ok, true);
    assert.equal(versions.values.length, 1);
  });

  it('creates services with product association', () => {
    const svc = createProductOperationsService();
    svc.createProduct('Platform', 'Desc', T0);
    const productId = createProductId('Platform');

    const svcResult = svc.createService(productId, 'API Gateway', 'API gateway service', 'production', 'platform-team', T0);
    assert.equal(svcResult.ok, true);
    assert.equal(svcResult.value?.serviceId, createServiceId(productId, 'API Gateway'));

    const statusUpdate = svc.updateServiceStatus(svcResult.value!.serviceId, 'degraded', T1);
    assert.equal(statusUpdate.ok, true);
    assert.equal(statusUpdate.value?.status, 'degraded');

    const services = svc.listServices(productId);
    assert.equal(services.values.length, 1);
  });

  it('manages environments and builds operational context', () => {
    const svc = createProductOperationsService();

    const prod = svc.createEnvironment('Production', 'production', 'default-tenant', T0);
    assert.equal(prod.ok, true);
    assert.equal(prod.value?.isProduction, true);

    const dev = svc.createEnvironment('Development', 'development', 'default-tenant', T0);
    assert.equal(dev.ok, true);
    assert.equal(dev.value?.isProduction, false);

    const envs = svc.listEnvironments('production');
    assert.equal(envs.values.length, 1);

    const ctx = svc.buildOperationalContext('product.test', 'default-tenant', T2, 'service.test', prod.value!.environmentId);
    assert.equal(ctx.productId, 'product.test');
    assert.equal(ctx.serviceId, 'service.test');
    assert.equal(ctx.environmentId, prod.value!.environmentId);
  });
});
