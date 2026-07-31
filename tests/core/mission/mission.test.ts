import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createMissionService } from '../../../src/application/mission/mission-service.js';

const createMockRepo = () => {
  const store = new Map<string, unknown>();
  return {
    save: async (m: unknown) => { const x = m as { missionId: string }; store.set(x.missionId, m); },
    findById: async (id: string) => (store.get(id) ?? null) as unknown,
    findByOrganization: async (orgId: string) => [...store.values()].filter((m: unknown) => (m as { scope: { organizationId: string } }).scope.organizationId === orgId),
    findByOwner: async (ownerId: string) => [...store.values()].filter((m: unknown) => (m as { owner: { entityId: string } }).owner.entityId === ownerId),
    delete: async (id: string) => store.delete(id),
  };
};

describe('Mission Domain (4.8A)', () => {
  it('creates mission with valid input', async () => {
    const repo = createMockRepo();
    const svc = createMissionService(repo as Parameters<typeof createMissionService>[0]);
    const result = await svc.createMission({
      name: 'Test Mission', description: 'A test',
      owner: { entityType: 'user', entityId: 'user.1', displayName: 'Tester' },
      scope: { organizationId: 'org.1' },
    });
    assert.equal(result.ok, true);
    assert.equal(result.value?.name, 'Test Mission');
    assert.equal(result.value?.status, 'draft');
  });

  it('rejects mission without name', async () => {
    const repo = createMockRepo();
    const svc = createMissionService(repo as Parameters<typeof createMissionService>[0]);
    const result = await svc.createMission({
      name: '', description: '', owner: { entityType: 'user', entityId: 'user.1', displayName: '' },
      scope: { organizationId: 'org.1' },
    });
    assert.equal(result.ok, false);
    assert.equal(result.errors[0].code, 'MISSION_INVALID');
  });

  it('enforces status transitions', async () => {
    const repo = createMockRepo();
    const svc = createMissionService(repo as Parameters<typeof createMissionService>[0]);
    const created = await svc.createMission({
      name: 'Status Test', description: '',
      owner: { entityType: 'user', entityId: 'user.1', displayName: '' },
      scope: { organizationId: 'org.1' },
    });
    assert.equal(created.ok, true);

    const activated = await svc.updateStatus(created.value!.missionId, 'active');
    assert.equal(activated.ok, true);
    assert.equal(activated.value?.status, 'active');

    const invalidTransition = await svc.updateStatus(created.value!.missionId, 'archived');
    assert.equal(invalidTransition.ok, false);
    assert.equal(invalidTransition.errors[0].code, 'MISSION_STATUS_INVALID');
  });

  it('lists missions by organization', async () => {
    const repo = createMockRepo();
    const svc = createMissionService(repo as Parameters<typeof createMissionService>[0]);
    await svc.createMission({ name: 'M1', description: '', owner: { entityType: 'user', entityId: 'u.1', displayName: '' }, scope: { organizationId: 'org.1' } });
    await svc.createMission({ name: 'M2', description: '', owner: { entityType: 'user', entityId: 'u.1', displayName: '' }, scope: { organizationId: 'org.1' } });
    await svc.createMission({ name: 'M3', description: '', owner: { entityType: 'user', entityId: 'u.1', displayName: '' }, scope: { organizationId: 'org.2' } });

    const org1 = await svc.listByOrganization('org.1');
    assert.equal(org1.values.length, 2);

    const org2 = await svc.listByOrganization('org.2');
    assert.equal(org2.values.length, 1);
  });
});
