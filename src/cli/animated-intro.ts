import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { locatePackageRoot } from '../infrastructure/config/packageMetadata.js';

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

const green = (s: string): string => `\x1b[32m${s}\x1b[0m`;
const dim = (s: string): string => `\x1b[2m${s}\x1b[0m`;
const clear = (): void => {
  process.stdout.write('\x1b[2J\x1b[H');
};

const matrixRain = async (cols: number, durationMs: number): Promise<void> => {
  const chars = 'アイウエオカキクケコサシスセソタチツテトナニヌネノ';

  const start = Date.now();
  const rows = process.stdout.rows || 30;

  while (Date.now() - start < durationMs) {
    const line: string[] = [];
    for (let c = 0; c < cols; c++) {
      if (Math.random() < 0.08) {
        const ch = chars[Math.floor(Math.random() * chars.length)] ?? '?';
        line.push(Math.random() < 0.3 ? `\x1b[37m${ch}\x1b[0m` : dim(ch));
      } else {
        line.push(' ');
      }
    }
    process.stdout.write(green(line.join('')) + '\n');
    await sleep(50);
    process.stdout.write(`\x1b[${rows}A`);
  }
};

export const showAnimatedIntro = async (): Promise<void> => {
  try {
    const root = await locatePackageRoot();
    const imagePath = path.join(root, 'data', 'assets', 'logo.jpg');

    if (!existsSync(imagePath)) return;

    const cols = process.stdout.columns || 100;

    clear();

    await matrixRain(cols, 1800);

    await sleep(100);

    clear();

    const ascii = execSync(`jp2a --width=100 "${imagePath}" 2>/dev/null`, {
      encoding: 'utf-8',
      timeout: 5000,
    });

    const lines = ascii.split('\n').filter((l) => l.trim().length > 0);
    if (lines.length === 0) return;

    for (const line of lines) {
      process.stdout.write(`${green(line)}\n`);
      await sleep(25);
    }

    const version = `v${process.env.npm_package_version ?? '0.1.0'}`;
    process.stdout.write(`\n${dim('>>> ')}${green('ORIVOX')}${dim(` ${version} initializing...`)}\n`);

    await sleep(3000);
    clear();
  } catch {
    /* skip animation on error */
  }
};
