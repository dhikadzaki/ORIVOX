import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export interface PackageMetadata {
  name: string;
  version: string;
}

const parseMetadata = (raw: string): PackageMetadata | null => {
  const value = JSON.parse(raw) as unknown;
  if (typeof value !== 'object' || value === null) return null;

  const record = value as Record<string, unknown>;
  if (record.name !== 'orivox' || typeof record.version !== 'string') {
    return null;
  }

  return { name: record.name, version: record.version };
};

export const locatePackageRoot = async (
  startUrl: string = import.meta.url
): Promise<string> => {
  let directory = path.dirname(fileURLToPath(startUrl));

  while (true) {
    const candidate = path.join(directory, 'package.json');

    try {
      const metadata = parseMetadata(await readFile(candidate, 'utf-8'));
      if (metadata) return directory;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== 'ENOENT') {
        throw new Error(`Unable to read ORIVOX package metadata at ${candidate}.`, {
          cause: error,
        });
      }
    }

    const parent = path.dirname(directory);
    if (parent === directory) break;
    directory = parent;
  }

  throw new Error('Unable to locate ORIVOX package metadata.');
};

export const loadPackageMetadata = async (
  startUrl: string = import.meta.url
): Promise<PackageMetadata> => {
  const root = await locatePackageRoot(startUrl);
  const metadata = parseMetadata(
    await readFile(path.join(root, 'package.json'), 'utf-8')
  );
  if (!metadata) throw new Error('ORIVOX package metadata is invalid.');
  return metadata;
};
