export interface ArchitectureConstraints {
  teamSize?: 'small' | 'medium' | 'large';
  domainComplexity?: 'small' | 'medium' | 'large';
  deploymentUnit?: 'single' | 'multiple';
  throughput?: 'low' | 'medium' | 'high';
  communicationStyle?: 'sync' | 'async' | 'mixed';
  coupling?: 'tight' | 'loose';
  latency?: 'low' | 'medium' | 'high';
  domainBoundaries?: 'clear' | 'emerging';
}

export interface ConstraintValidation {
  valid: boolean;
  errors: string[];
}

export const validateConstraints = (
  constraints: ArchitectureConstraints
): ConstraintValidation => {
  const errors: string[] = [];

  if (
    typeof constraints !== 'object' ||
    constraints === null ||
    Array.isArray(constraints)
  ) {
    return {
      valid: false,
      errors: ['Architecture constraints must be provided as an object.'],
    };
  }

  const isEmpty =
    Object.values(constraints).every((v) => v === undefined) ||
    Object.keys(constraints).length === 0;

  if (isEmpty) {
    errors.push('At least one constraint must be provided for a recommendation.');
  }

  const allowed = {
    teamSize: ['small', 'medium', 'large'],
    domainComplexity: ['small', 'medium', 'large'],
    deploymentUnit: ['single', 'multiple'],
    throughput: ['low', 'medium', 'high'],
    communicationStyle: ['sync', 'async', 'mixed'],
    coupling: ['tight', 'loose'],
    latency: ['low', 'medium', 'high'],
    domainBoundaries: ['clear', 'emerging'],
  } as const;

  for (const [key, value] of Object.entries(constraints)) {
    if (!Object.prototype.hasOwnProperty.call(allowed, key)) {
      errors.push(`Unknown architecture constraint '${key}'.`);
      continue;
    }

    if (value === undefined) continue;
    const values = allowed[key as keyof typeof allowed];
    if (!values.includes(value as never)) {
      errors.push(
        `Invalid value '${value}' for ${key}. Allowed: ${values.join(', ')}.`
      );
    }
  }

  return { valid: errors.length === 0, errors };
};
