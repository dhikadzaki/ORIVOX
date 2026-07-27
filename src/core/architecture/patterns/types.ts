export interface DesignPattern {
  id: string;
  name: string;
  category: 'creational' | 'structural' | 'behavioral';
  description: string;
  intent: string;
  applicability: string[];
  consequences: string[];
  examples: string[];
}

export interface PatternRegistry {
  getAll(): DesignPattern[];
  getById(id: string): DesignPattern | undefined;
  getByCategory(category: DesignPattern['category']): DesignPattern[];
}
