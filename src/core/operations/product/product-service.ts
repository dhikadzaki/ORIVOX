import {
  PRODUCT_OPERATIONS_SCHEMA_VERSION,
  createProductId,
  createServiceId,
  createVersionId,
  createEnvironmentId,
  createOperationsMetadata,
  createProductOperationsError,
  isProductStatus,
  type Environment,
  type EnvironmentType,
  type OperationalContext,
  type OperationsMetadata,
  type Product,
  type ProductOperationsResult,
  type ProductStatus,
  type ProductVersion,
  type ReleaseRef,
  type Service,
  type ServiceStatus,
} from './product-models.js';

const ok = <T>(value: T): ProductOperationsResult<T> => Object.freeze({
  ok: true,
  value: structuredClone(value) as T,
  values: Object.freeze([structuredClone(value) as T]),
  warnings: Object.freeze([]),
  errors: Object.freeze([]),
  metadata: createOperationsMetadata(),
});

const okList = <T>(values: readonly T[]): ProductOperationsResult<T> => Object.freeze({
  ok: true,
  values: Object.freeze(values.map((v) => structuredClone(v) as T)),
  warnings: Object.freeze([]),
  errors: Object.freeze([]),
  metadata: createOperationsMetadata(),
});

const fail = <T>(code: string, message: string): ProductOperationsResult<T> => Object.freeze({
  ok: false,
  values: Object.freeze([]),
  warnings: Object.freeze([]),
  errors: Object.freeze([createProductOperationsError(code, message)]),
  metadata: createOperationsMetadata(),
});

export type ProductOperationsService = Readonly<{
  createProduct(name: string, description: string, timestamp: string, metadata?: OperationsMetadata): ProductOperationsResult<Product>;
  updateProduct(productId: string, overrides: Partial<Pick<Product, 'name' | 'description' | 'status'>>, timestamp: string): ProductOperationsResult<Product>;
  getProduct(productId: string): ProductOperationsResult<Product>;
  listProducts(status?: ProductStatus): ProductOperationsResult<Product>;

  createVersion(productId: string, semver: string, changelog: string, timestamp: string): ProductOperationsResult<ProductVersion>;
  releaseVersion(versionId: string, releaseRef: ReleaseRef, timestamp: string): ProductOperationsResult<ProductVersion>;
  getVersion(versionId: string): ProductOperationsResult<ProductVersion>;
  listVersions(productId: string): ProductOperationsResult<ProductVersion>;

  createService(productId: string, name: string, description: string, environment: EnvironmentType, ownerTeam: string, timestamp: string, metadata?: OperationsMetadata): ProductOperationsResult<Service>;
  updateServiceStatus(serviceId: string, status: ServiceStatus, timestamp: string): ProductOperationsResult<Service>;
  getService(serviceId: string): ProductOperationsResult<Service>;
  listServices(productId?: string): ProductOperationsResult<Service>;

  createEnvironment(name: string, type: EnvironmentType, tenantScope: string, timestamp: string): ProductOperationsResult<Environment>;
  getEnvironment(environmentId: string): ProductOperationsResult<Environment>;
  listEnvironments(type?: EnvironmentType): ProductOperationsResult<Environment>;

  buildOperationalContext(productId: string, tenantScope: string, timestamp: string, serviceId?: string, environmentId?: string): OperationalContext;
}>;

export const createProductOperationsService = (): ProductOperationsService => {
  let products = Object.freeze([] as Product[]);
  let versions = Object.freeze([] as ProductVersion[]);
  let services = Object.freeze([] as Service[]);
  let environments = Object.freeze([] as Environment[]);

  const readProduct = (productId: string): Product | undefined => products.find((p) => p.productId === productId);
  const readVersion = (versionId: string): ProductVersion | undefined => versions.find((v) => v.versionId === versionId);
  const readService = (serviceId: string): Service | undefined => services.find((s) => s.serviceId === serviceId);
  const readEnvironment = (environmentId: string): Environment | undefined => environments.find((e) => e.environmentId === environmentId);

  const storeProduct = (product: Product): void => {
    products = Object.freeze([...products.filter((p) => p.productId !== product.productId), structuredClone(product) as Product]
      .sort((a, b) => a.productId.localeCompare(b.productId)));
  };
  const storeVersion = (version: ProductVersion): void => {
    versions = Object.freeze([...versions.filter((v) => v.versionId !== version.versionId), structuredClone(version) as ProductVersion]
      .sort((a, b) => a.versionId.localeCompare(b.versionId)));
  };
  const storeService = (service: Service): void => {
    services = Object.freeze([...services.filter((s) => s.serviceId !== service.serviceId), structuredClone(service) as Service]
      .sort((a, b) => a.serviceId.localeCompare(b.serviceId)));
  };
  const storeEnvironment = (environment: Environment): void => {
    environments = Object.freeze([...environments.filter((e) => e.environmentId !== environment.environmentId), structuredClone(environment) as Environment]
      .sort((a, b) => a.environmentId.localeCompare(b.environmentId)));
  };

  const service: ProductOperationsService = Object.freeze({
    createProduct: (name, description, timestamp, metadata): ProductOperationsResult<Product> => {
      if (name.trim().length === 0) return fail('PRODUCT_NAME_INVALID', 'Product name is required.');
      const productId = createProductId(name);
      if (readProduct(productId) !== undefined) return fail('PRODUCT_DUPLICATE', 'Product already exists.');
      const product: Product = Object.freeze({
        schemaVersion: PRODUCT_OPERATIONS_SCHEMA_VERSION,
        productId, name, description,
        status: 'active', version: 1,
        createdAt: timestamp, updatedAt: timestamp,
        metadata: createOperationsMetadata(metadata),
      });
      storeProduct(product);
      return ok(product);
    },
    updateProduct: (productId, overrides, timestamp): ProductOperationsResult<Product> => {
      const current = readProduct(productId);
      if (current === undefined) return fail('PRODUCT_NOT_FOUND', 'Product was not found.');
      if (overrides.status !== undefined && !isProductStatus(overrides.status)) return fail('PRODUCT_STATUS_INVALID', 'Invalid product status.');
      const updated: Product = Object.freeze({ ...current, ...overrides, version: current.version + 1, updatedAt: timestamp, metadata: createOperationsMetadata() });
      storeProduct(updated);
      return ok(updated);
    },
    getProduct: (productId): ProductOperationsResult<Product> => {
      const product = readProduct(productId);
      if (product === undefined) return fail('PRODUCT_NOT_FOUND', 'Product was not found.');
      return ok(product);
    },
    listProducts: (status): ProductOperationsResult<Product> => {
      const filtered = status === undefined ? products : products.filter((p) => p.status === status);
      return okList(filtered);
    },

    createVersion: (productId, semver, changelog, timestamp): ProductOperationsResult<ProductVersion> => {
      if (readProduct(productId) === undefined) return fail('PRODUCT_NOT_FOUND', 'Product was not found.');
      const versionId = createVersionId(productId, semver);
      if (readVersion(versionId) !== undefined) return fail('VERSION_DUPLICATE', 'Version already exists.');
      const version: ProductVersion = Object.freeze({
        schemaVersion: PRODUCT_OPERATIONS_SCHEMA_VERSION, versionId, productId, semver,
        status: 'planned', releaseRefs: Object.freeze([]), architectureProjectRefs: Object.freeze([]),
        engineeringProjectRefs: Object.freeze([]), changelogSummary: changelog,
        createdAt: timestamp, updatedAt: timestamp, metadata: createOperationsMetadata(),
      });
      storeVersion(version);
      return ok(version);
    },
    releaseVersion: (versionId, releaseRef, timestamp): ProductOperationsResult<ProductVersion> => {
      const current = readVersion(versionId);
      if (current === undefined) return fail('VERSION_NOT_FOUND', 'Version was not found.');
      if (current.status === 'retired') return fail('VERSION_RETIRED', 'Cannot release a retired version.');
      const released: ProductVersion = Object.freeze({
        ...current, status: 'active',
        releaseRefs: Object.freeze([...current.releaseRefs, structuredClone(releaseRef) as ReleaseRef]),
        updatedAt: timestamp, releasedAt: timestamp, metadata: createOperationsMetadata(),
      });
      storeVersion(released);
      return ok(released);
    },
    getVersion: (versionId): ProductOperationsResult<ProductVersion> => {
      const version = readVersion(versionId);
      if (version === undefined) return fail('VERSION_NOT_FOUND', 'Version was not found.');
      return ok(version);
    },
    listVersions: (productId): ProductOperationsResult<ProductVersion> => {
      const filtered = versions.filter((v) => v.productId === productId);
      return okList(filtered);
    },

    createService: (productId, name, description, environment, ownerTeam, timestamp, metadata): ProductOperationsResult<Service> => {
      if (readProduct(productId) === undefined) return fail('PRODUCT_NOT_FOUND', 'Product was not found.');
      const serviceId = createServiceId(productId, name);
      if (readService(serviceId) !== undefined) return fail('SERVICE_DUPLICATE', 'Service already exists.');
      const svc: Service = Object.freeze({
        schemaVersion: PRODUCT_OPERATIONS_SCHEMA_VERSION, serviceId, productId, name, description,
        status: 'active', version: 1, environment, ownerTeam,
        dependencies: Object.freeze([]), releaseRefs: Object.freeze([]),
        createdAt: timestamp, updatedAt: timestamp, metadata: createOperationsMetadata(metadata),
      });
      storeService(svc);
      return ok(svc);
    },
    updateServiceStatus: (serviceId, status, timestamp): ProductOperationsResult<Service> => {
      const current = readService(serviceId);
      if (current === undefined) return fail('SERVICE_NOT_FOUND', 'Service was not found.');
      const updated: Service = Object.freeze({ ...current, status, version: current.version + 1, updatedAt: timestamp, metadata: createOperationsMetadata() });
      storeService(updated);
      return ok(updated);
    },
    getService: (serviceId): ProductOperationsResult<Service> => {
      const svc = readService(serviceId);
      if (svc === undefined) return fail('SERVICE_NOT_FOUND', 'Service was not found.');
      return ok(svc);
    },
    listServices: (productId): ProductOperationsResult<Service> => {
      const filtered = productId === undefined ? services : services.filter((s) => s.productId === productId);
      return okList(filtered);
    },

    createEnvironment: (name, type, tenantScope, timestamp): ProductOperationsResult<Environment> => {
      const environmentId = createEnvironmentId(name);
      if (readEnvironment(environmentId) !== undefined) return fail('ENVIRONMENT_DUPLICATE', 'Environment already exists.');
      const env: Environment = Object.freeze({
        schemaVersion: PRODUCT_OPERATIONS_SCHEMA_VERSION, environmentId, name, type,
        serviceIds: Object.freeze([]), tenantScope,
        isProduction: type === 'production' || type === 'dr',
        createdAt: timestamp, metadata: createOperationsMetadata(),
      });
      storeEnvironment(env);
      return ok(env);
    },
    getEnvironment: (environmentId): ProductOperationsResult<Environment> => {
      const env = readEnvironment(environmentId);
      if (env === undefined) return fail('ENVIRONMENT_NOT_FOUND', 'Environment was not found.');
      return ok(env);
    },
    listEnvironments: (type): ProductOperationsResult<Environment> => {
      const filtered = type === undefined ? environments : environments.filter((e) => e.type === type);
      return okList(filtered);
    },

    buildOperationalContext: (productId, tenantScope, timestamp, serviceId, environmentId): OperationalContext => Object.freeze({
      productId,
      ...(serviceId === undefined ? {} : { serviceId }),
      ...(environmentId === undefined ? {} : { environmentId }),
      tenantScope, timestamp,
      metadata: createOperationsMetadata({ schemaVersion: PRODUCT_OPERATIONS_SCHEMA_VERSION }),
    }),
  });

  return service;
};
