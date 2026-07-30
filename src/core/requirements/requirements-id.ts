export const normalizeRequirementValue = (value: string): string =>
  value.normalize('NFKC').replace(/\s+/gu, ' ').trim().toLocaleLowerCase('en-US');

const canonicalize = (value: unknown): string => {
  if (value === null || typeof value === 'boolean' || typeof value === 'number') {
    return JSON.stringify(value);
  }
  if (typeof value === 'string') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map(canonicalize).join(',')}]`;
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, entry]) => entry !== undefined)
      .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0));
    return `{${entries
      .map(([key, entry]) => `${JSON.stringify(key)}:${canonicalize(entry)}`)
      .join(',')}}`;
  }
  throw new TypeError('Stable IDs only support JSON-compatible values');
};

export const createStableRequirementId = (
  namespace: string,
  value: string
): string => {
  if (!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u.test(namespace)) {
    throw new TypeError('ID namespace must be lowercase kebab-case');
  }
  const normalizedValue = normalizeRequirementValue(value);
  if (normalizedValue.length === 0) {
    throw new TypeError('ID value must not be empty');
  }
  const bytes = new TextEncoder().encode(normalizedValue);
  let hash = 0xcbf29ce484222325n;
  for (const byte of bytes) {
    hash ^= BigInt(byte);
    hash = BigInt.asUintN(64, hash * 0x100000001b3n);
  }
  return `${namespace}-${hash.toString(16).padStart(16, '0')}`;
};

export const createRequirementsAnalysisId = (
  analysis: Record<string, unknown>
): string => {
  const content = Object.fromEntries(
    Object.entries(analysis).filter(
      ([key]) => key !== 'id' && key !== 'createdAt' && key !== 'updatedAt'
    )
  );
  return createStableRequirementId(
    'requirements-analysis',
    canonicalize(content)
  );
};
