import { HealthReport, HealthStatus } from '../application/health/system-patrol.js';
import { c, print, section } from './output.js';

const statusPresentation: Record<
  HealthStatus,
  { icon: string; color: ReturnType<typeof c> }
> = {
  PASS: { icon: '✓', color: c('green') },
  WARNING: { icon: '!', color: c('yellow') },
  FAIL: { icon: '✗', color: c('red') },
};

export const printHealthReport = (
  report: HealthReport,
  title: string
): void => {
  section(title);
  for (const check of report.checks) {
    const presentation = statusPresentation[check.status];
    const repaired = check.repaired ? ' (repaired)' : '';
    print(
      `${presentation.color}${presentation.icon}${c('reset')} ${c('bold')}${check.label}${c('reset')}: ${check.message}${repaired}`
    );
    for (const detail of check.details ?? []) print(`  ${detail}`);
    if (check.action) print(`  Fix: ${check.action}`);
  }
  print(`Overall: ${report.status}`);
  print();
};
