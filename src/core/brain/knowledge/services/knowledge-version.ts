export interface SemanticVersion {
  major: number;
  minor: number;
  patch: number;
}

export const parseSemanticVersion = (
  version: string
): SemanticVersion | undefined => {
  const match = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.exec(
    version
  );
  if (!match) return undefined;
  const parsed = {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
  };
  return Object.values(parsed).every(Number.isSafeInteger) ? parsed : undefined;
};

export const compareSemanticVersions = (
  left: string,
  right: string
): number => {
  const leftVersion = parseSemanticVersion(left);
  const rightVersion = parseSemanticVersion(right);
  if (!leftVersion || !rightVersion) {
    throw new Error(`Invalid semantic version comparison: ${left}, ${right}.`);
  }

  return (
    leftVersion.major - rightVersion.major ||
    leftVersion.minor - rightVersion.minor ||
    leftVersion.patch - rightVersion.patch
  );
};

export const satisfiesVersionRange = (
  version: string,
  versionRange: string
): boolean => {
  if (!parseSemanticVersion(version)) return false;
  if (versionRange === '*') return true;
  if (versionRange.startsWith('>=')) {
    const base = versionRange.slice(2);
    return Boolean(
      parseSemanticVersion(base) && compareSemanticVersions(version, base) >= 0
    );
  }
  if (versionRange.startsWith('^')) {
    const baseText = versionRange.slice(1);
    const base = parseSemanticVersion(baseText);
    const candidate = parseSemanticVersion(version);
    if (!base || !candidate || compareSemanticVersions(version, baseText) < 0) {
      return false;
    }
    if (base.major > 0) {
      return candidate.major === base.major;
    }
    if (base.minor > 0) {
      return candidate.major === 0 && candidate.minor === base.minor;
    }
    return (
      candidate.major === 0 &&
      candidate.minor === 0 &&
      candidate.patch === base.patch
    );
  }
  return Boolean(
    parseSemanticVersion(versionRange) &&
      compareSemanticVersions(version, versionRange) === 0
  );
};

export const isSupportedVersionRange = (versionRange: unknown): boolean => {
  return (
    versionRange === '*' ||
    (typeof versionRange === 'string' &&
      (versionRange.startsWith('>=')
        ? Boolean(parseSemanticVersion(versionRange.slice(2)))
        : versionRange.startsWith('^')
          ? Boolean(parseSemanticVersion(versionRange.slice(1)))
          : Boolean(parseSemanticVersion(versionRange))))
  );
};
