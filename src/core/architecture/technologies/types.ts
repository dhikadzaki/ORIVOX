export type TechnologyCategory =
  | 'language'
  | 'runtime'
  | 'database'
  | 'messaging'
  | 'container'
  | 'orchestration'
  | 'proxy'
  | 'cache';

export type MaturityLevel = 'low' | 'medium' | 'high';
export type ComplexityLevel = 'low' | 'medium' | 'high';

export interface Technology {
  id: string;
  name: string;
  category: TechnologyCategory;
  description: string;
  strengths: string[];
  weaknesses: string[];
  useCases: string[];
  scalability: MaturityLevel;
  learningCurve: ComplexityLevel;
  operationalComplexity: ComplexityLevel;
}

export interface TechnologyRegistry {
  getAll(): Technology[];
  getById(id: string): Technology | undefined;
  getByCategory(category: TechnologyCategory): Technology[];
}
