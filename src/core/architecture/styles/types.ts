export interface ArchitectureStyle {
  id: string;
  name: string;
  overview: string;
  description: string;
  benefits: string[];
  tradeoffs: string[];
  complexity: 'low' | 'medium' | 'high';
  maintainability: 'low' | 'medium' | 'high';
  scalability: 'low' | 'medium' | 'high';
  typicalUseCases: string[];
  recommendedTeamSize: 'small' | 'medium' | 'large';
  deploymentCharacteristics: string[];
}

export interface StyleRegistry {
  getAll(): ArchitectureStyle[];
  getById(id: string): ArchitectureStyle | undefined;
}
