import type { Product, ProductVersion, Service, Environment, ProductOperationsResult } from './product-models.js';

export type ProductRepository = Readonly<{
  findById(productId: string): ProductOperationsResult<Product>;
  save(product: Product): ProductOperationsResult<Product>;
  delete(productId: string): ProductOperationsResult<void>;
  list(): ProductOperationsResult<readonly Product[]>;
  findByName(name: string): ProductOperationsResult<Product | undefined>;
}>;

export type ProductVersionRepository = Readonly<{
  findById(versionId: string): ProductOperationsResult<ProductVersion>;
  findByProductId(productId: string): ProductOperationsResult<readonly ProductVersion[]>;
  save(version: ProductVersion): ProductOperationsResult<ProductVersion>;
  delete(versionId: string): ProductOperationsResult<void>;
}>;

export type ServiceRepository = Readonly<{
  findById(serviceId: string): ProductOperationsResult<Service>;
  findByProductId(productId: string): ProductOperationsResult<readonly Service[]>;
  save(service: Service): ProductOperationsResult<Service>;
  delete(serviceId: string): ProductOperationsResult<void>;
  list(): ProductOperationsResult<readonly Service[]>;
}>;

export type EnvironmentRepository = Readonly<{
  findById(environmentId: string): ProductOperationsResult<Environment>;
  save(environment: Environment): ProductOperationsResult<Environment>;
  list(): ProductOperationsResult<readonly Environment[]>;
}>;

export type ProductUnitOfWork = Readonly<{
  productRepository: ProductRepository;
  versionRepository: ProductVersionRepository;
  serviceRepository: ServiceRepository;
  environmentRepository: EnvironmentRepository;
}>;
