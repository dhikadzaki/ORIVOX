export interface ArchitecturePrinciple {
  id: string;
  name: string;
  description: string;
  purpose: string;
  advantages: string[];
  disadvantages: string[];
  whenToUse: string[];
  whenNotToUse: string[];
  examples: string[];
  references: string[];
}

export interface PrincipleRegistry {
  getAll(): ArchitecturePrinciple[];
  getById(id: string): ArchitecturePrinciple | undefined;
  findByName(name: string): ArchitecturePrinciple | undefined;
}
