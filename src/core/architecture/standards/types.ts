export interface ArchitectureStandard {
  id: string;
  name: string;
  description: string;
  purpose: string;
  scope: string;
  references: string[];
}

export interface StandardRegistry {
  getAll(): ArchitectureStandard[];
  getById(id: string): ArchitectureStandard | undefined;
}
