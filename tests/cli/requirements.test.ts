import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';

import { parseRequirementsAnalyzeArguments } from '../../src/cli/commands/requirements.js';
import {
  renderRequirementsTerminal,
  renderRequirementsMarkdown,
  renderRequirementsJson,
  renderQuestionsTerminal,
  renderSessionStatus,
  sanitizeRequirementsOutput,
} from '../../src/cli/requirements-report.js';
import { analyzeRequirementsDeterministically } from '../../src/core/requirements/index.js';
import { getRequirementsAnalysisFilePath } from '../../src/infrastructure/config/requirementsAnalysisConfig.js';
import { getRequirementsSessionFilePath } from '../../src/infrastructure/config/requirementsSessionConfig.js';

const entry = path.join(process.cwd(), 'dist', 'src', 'index.js');
const temporaryDirectories: string[] = [];

const createTemporaryDirectory = async (): Promise<string> => {
  const directory = await mkdtemp(path.join(tmpdir(), 'orivox-requirements-cli-'));
  temporaryDirectories.push(directory);
  return directory;
};

afterEach(async () => {
  await Promise.all(
    temporaryDirectories.splice(0).map((directory) =>
      rm(directory, { recursive: true, force: true })
    )
  );
});

const runCli = (cwd: string, args: string[], input?: string) => {
  const environment: NodeJS.ProcessEnv = { ...process.env, NO_COLOR: '1' };
  delete environment.OPENAI_API_KEY;
  delete environment.ORIVOX_PROVIDER;
  delete environment.ORIVOX_MODEL;
  delete environment.OLLAMA_HOST;
  return spawnSync(process.execPath, [entry, ...args], {
    cwd,
    encoding: 'utf-8',
    timeout: 30_000,
    env: environment,
    ...(input === undefined ? {} : { input }),
  });
};

const initialize = (cwd: string): void => {
  const result = runCli(cwd, ['init', 'requirements-test']);
  assert.equal(result.status, 0, result.stderr);
};

const completeInput = [
  'Project Goal: Build an order management API architecture.',
  'Problem Statement: Manual processing is slow.',
  'Stakeholders: Customers, Operations',
  'Actors: Customer',
  'Functional Requirement: Customer must create an order.',
  'Non-Functional Requirement: Availability must be 99.9 percent.',
  'Constraint: Use Node.js.',
].join('\n');

describe('requirements CLI argument and output boundaries', () => {
  it('parses deterministic, no-save, format, and literal flag-like input', () => {
    assert.deepEqual(
      parseRequirementsAnalyzeArguments([
        '--deterministic',
        '--no-save',
        '--format=json',
        '--',
        'support --verbose text',
      ]),
      {
        input: 'support --verbose text',
        deterministic: true,
        save: false,
        format: 'json',
      }
    );
    assert.equal(
      parseRequirementsAnalyzeArguments(['--format=json', '--format=markdown', 'x']),
      '--format may only be specified once.'
    );
  });

  it('removes terminal control sequences from requirements output', () => {
    assert.equal(sanitizeRequirementsOutput('safe\u001b[31mred\u0007'), 'safered');
    const analysis = analyzeRequirementsDeterministically(
      'Design a REST API architecture.',
      { now: '2026-07-27T12:00:00.000Z' }
    );
    assert.doesNotMatch(renderRequirementsTerminal(analysis), /\u001b/u);
  });

  it('rejects duplicate options and returns error string', () => {
    assert.equal(
      typeof parseRequirementsAnalyzeArguments(['--deterministic', '--deterministic', 'x']),
      'string'
    );
    assert.equal(
      typeof parseRequirementsAnalyzeArguments(['--no-save', '--no-save', 'x']),
      'string'
    );
    assert.equal(
      typeof parseRequirementsAnalyzeArguments(['--unknown', 'x']),
      'string'
    );
  });

  it('accepts format with space', () => {
    const result = parseRequirementsAnalyzeArguments(['--format', 'markdown', 'test input']);
    if (typeof result === 'object') {
      assert.equal(result.format, 'markdown');
      assert.equal(result.input, 'test input');
    } else {
      assert.fail('expected object');
    }
  });
});

describe('requirements renderer output', () => {
  it('renders terminal output with warnings', () => {
    const analysis = analyzeRequirementsDeterministically(
      'Design a REST API architecture.',
      { now: '2026-07-27T12:00:00.000Z' }
    );
    const rendered = renderRequirementsTerminal(analysis, ['test warning']);
    assert.match(rendered, /Warnings/u);
    assert.match(rendered, /test warning/u);
    assert.match(rendered, /Provenance:/u);
  });

  it('renders terminal output with confidence and metadata', () => {
    const analysis = analyzeRequirementsDeterministically(
      'Design a REST API architecture.',
      { now: '2026-07-27T12:00:00.000Z' }
    );
    const rendered = renderRequirementsTerminal(analysis);
    assert.match(rendered, /Confidence:/u);
    assert.match(rendered, /Mode:/u);
    assert.match(rendered, /Analysis ID:/u);
  });

  it('renders markdown with all sections', () => {
    const analysis = analyzeRequirementsDeterministically(
      'Design a REST API architecture.',
      { now: '2026-07-27T12:00:00.000Z' }
    );
    const rendered = renderRequirementsMarkdown(analysis);
    assert.match(rendered, /# Requirements Analysis/u);
    assert.match(rendered, /## Project Goal/u);
    assert.match(rendered, /## Domain Events/u);
    assert.match(rendered, /_None established\._/u);
  });

  it('renders JSON with valid structure', () => {
    const analysis = analyzeRequirementsDeterministically(
      'Goal: Build auth system.\nActor: User\nFR: User must log in.',
      { now: '2026-07-27T12:00:00.000Z' }
    );
    const rendered = renderRequirementsJson(analysis);
    const parsed = JSON.parse(rendered);
    assert.equal(parsed.schemaVersion, 1);
    assert.equal(parsed.status, 'NEEDS_CLARIFICATION');
    assert.ok(parsed.id);
  });

  it('renders questions terminal with items', () => {
    const analysis = analyzeRequirementsDeterministically(
      'Design an API.',
      { now: '2026-07-27T12:00:00.000Z' }
    );
    const questions = analysis.clarificationQuestions;
    const output = renderQuestionsTerminal(questions);
    assert.match(output, /\[required\]/u);
    assert.match(output, /\[optional\]/u);
    assert.doesNotMatch(output, /No clarification questions remain/u);
  });

  it('renders session status with analysis', () => {
    const analysis = analyzeRequirementsDeterministically(
      'Design an API.',
      { now: '2026-07-27T12:00:00.000Z' }
    );
    const session = {
      schemaVersion: 1 as const,
      id: 'test-session-123',
      mode: 'DETERMINISTIC' as const,
      status: 'ACTIVE' as const,
      turns: [],
      currentAnalysis: analysis,
      pendingQuestionIds: analysis.clarificationQuestions.map(q => q.id),
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };
    const output = renderSessionStatus(session);
    assert.match(output, /test-session/u);
    assert.match(output, /DETERMINISTIC/u);
  });

  it('renders terminal with complete analysis (all sections)', () => {
    const input = [
      'Project Goal: Design system',
      'Problem: Manual delays',
      'Stakeholders: Team A',
      'Actors: Admin',
      'FR: Admin must configure system.',
      'NFR: Uptime 99.9%.',
      'Business rule: Only admin can deploy.',
      'Constraint: Use Linux.',
      'Assumption: Network is reliable.',
      'Entities: Config, Log',
      'Bounded context: Admin console',
      'Domain event: ConfigChanged',
      'Risk: Single point of failure.',
    ].join('\n');
    const analysis = analyzeRequirementsDeterministically(
      input,
      { now: '2026-07-27T12:00:00.000Z' }
    );
    const terminal = renderRequirementsTerminal(analysis);
    assert.match(terminal, /Business Rules/u);
    assert.match(terminal, /Entities/u);
    assert.match(terminal, /Bounded Contexts/u);
    assert.match(terminal, /Domain Events/u);
    assert.match(terminal, /Risks/u);
    // Status depends on scope and extraction coverage; ensure all section headers appear
    assert.match(terminal, /Business Rules/u);
    assert.match(terminal, /Risks/u);

    const markdown = renderRequirementsMarkdown(analysis);
    assert.match(markdown, /## Business Rules/u);
    assert.match(markdown, /## Domain Events/u);
    assert.match(markdown, /## Risks/u);
  });
});

describe('packaged requirements CLI', () => {
  it('analyzes deterministically, saves, reads, exports, and clears', async () => {
    const cwd = await createTemporaryDirectory();
    initialize(cwd);

    const analyzed = runCli(cwd, [
      'requirements',
      'analyze',
      '--deterministic',
      '--format',
      'json',
      completeInput,
    ]);
    assert.equal(analyzed.status, 0, analyzed.stderr);
    assert.equal(analyzed.stdout.includes('Startup Health'), false);
    const analysis = JSON.parse(analyzed.stdout) as {
      schemaVersion: number;
      status: string;
      mode: string;
      id: string;
    };
    assert.equal(analysis.schemaVersion, 1);
    assert.equal(analysis.status, 'COMPLETE');
    assert.equal(analysis.mode, 'DETERMINISTIC');
    assert.match(analysis.id, /^requirements-analysis-/u);
    assert.equal(
      JSON.parse(await readFile(getRequirementsAnalysisFilePath(cwd), 'utf-8')).id,
      analysis.id
    );

    const shown = runCli(cwd, [
      'requirements',
      'show',
      '--format=json',
    ]);
    assert.equal(shown.status, 0, shown.stderr);
    assert.equal(JSON.parse(shown.stdout).id, analysis.id);

    const markdown = runCli(cwd, [
      'requirements',
      'export',
      '--format=markdown',
    ]);
    assert.equal(markdown.status, 0, markdown.stderr);
    assert.match(markdown.stdout, /^# Requirements Analysis/u);
    assert.match(markdown.stdout, /## Domain Events/u);

    const cleared = runCli(cwd, ['requirements', 'clear']);
    assert.equal(cleared.status, 0, cleared.stderr);
    const missing = runCli(cwd, ['requirements', 'show']);
    assert.equal(missing.status, 1);
    await assert.rejects(access(getRequirementsAnalysisFilePath(cwd)));
  });

  it('honors no-save and does not persist out-of-scope analyses', async () => {
    const cwd = await createTemporaryDirectory();
    initialize(cwd);

    const noSave = runCli(cwd, [
      'requirements',
      'analyze',
      '--deterministic',
      '--no-save',
      'Design a REST API architecture.',
    ]);
    assert.equal(noSave.status, 0, noSave.stderr);
    await assert.rejects(access(getRequirementsAnalysisFilePath(cwd)));

    const outOfScope = runCli(cwd, [
      'requirements',
      'analyze',
      '--deterministic',
      'Write a romantic poem and song.',
    ]);
    assert.equal(outOfScope.status, 0, outOfScope.stderr);
    assert.match(outOfScope.stdout, /OUT_OF_SCOPE/u);
    await assert.rejects(access(getRequirementsAnalysisFilePath(cwd)));
  });

  it('starts and resumes a persisted deterministic REPL session', async () => {
    const cwd = await createTemporaryDirectory();
    initialize(cwd);

    const first = runCli(
      cwd,
      ['requirements', 'session', '--deterministic'],
      'Design a REST API architecture.\n/quit\n'
    );
    assert.equal(first.status, 0, first.stderr);
    assert.match(first.stdout, /ORIVOX.*Requirements mode/u);
    assert.match(first.stdout, /inside orivox>/u);
    assert.match(first.stdout, /prompt orivox>/u);
    assert.doesNotMatch(first.stdout, /requirements>/u);
    assert.match(first.stdout, /Session saved for resume/u);
    const session = JSON.parse(
      await readFile(getRequirementsSessionFilePath(cwd), 'utf-8')
    ) as { mode: string; turns: unknown[] };
    assert.equal(session.mode, 'DETERMINISTIC');
    assert.equal(session.turns.length, 1);

    const resumed = runCli(
      cwd,
      ['requirements', 'session', '--deterministic'],
      '/status\n/quit\n'
    );
    assert.equal(resumed.status, 0, resumed.stderr);
    assert.match(resumed.stdout, /Turns: 1/u);
  });
});
