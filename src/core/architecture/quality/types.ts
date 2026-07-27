export interface QualityAttribute {
  id: string;
  name: string;
  definition: string;
  measurement: string;
  tradeoffs: string[];
  recommendations: string[];
}

export interface QualityRegistry {
  getAll(): QualityAttribute[];
  getById(id: string): QualityAttribute | undefined;
}
