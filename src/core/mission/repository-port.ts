import type { Mission } from './models.js';

export interface MissionRepository {
  save(mission: Mission): Promise<void>;
  findById(missionId: string): Promise<Mission | null>;
  findByOrganization(organizationId: string): Promise<readonly Mission[]>;
  findByOwner(ownerId: string): Promise<readonly Mission[]>;
  delete(missionId: string): Promise<boolean>;
}
