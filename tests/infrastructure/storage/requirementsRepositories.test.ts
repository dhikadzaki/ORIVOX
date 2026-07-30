import assert from 'node:assert/strict';
import {
  access,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import {
  createRequirementsAnalysis,
  createStableRequirementId,
  RequirementsValidationError,
  type RequirementsAnalysis,
  type RequirementsSession,
} from '../../../src/core/requirements/index.js';
import {
  getRequirementsAnalysisFilePath,
  REQUIREMENTS_ANALYSIS_FILE_NAME,
} from '../../../src/infrastructure/config/requirementsAnalysisConfig.js';
import {
  getRequirementsSessionFilePath,
  REQUIREMENTS_SESSION_FILE_NAME,
} from '../../../src/infrastructure/config/requirementsSessionConfig.js';
import { getWorkspaceDir } from '../../../src/infrastructure/config/workspaceConfig.js';
import { createFileRequirementsAnalysisRepository } from '../../../src/infrastructure/storage/requirementsAnalysisRepository.js';
import { createFileRequirementsSessionRepository } from '../../../src/infrastructure/storage/requirementsSessionRepository.js';

const NOW = '2026-07-27T12:00:00.000Z';

const withTempDirectory = async <T>(
  run: (cwd: string) => Promise<T>
): Promise<T> => {
  const cwd = await mkdtemp(path.join(os.tmpdir(), 'orivox-requirements-'));
  try {
    return await run(cwd);
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
};

const createAnalysis = (input = 'Design a REST API architecture.') =>
  createRequirementsAnalysis(
    {
      originalInput: input,
      scopeEvaluation: {
        request: input.trim(),
        classification: 'SUPPORTED',
        confidence: 'high',
        score: 1,
        matchedIndicators: [],
        reason: 'The request concerns software architecture.',
      },
    },
    { now: NOW }
  );

const createSession = (
  analysis = createAnalysis()
): RequirementsSession => ({
  schemaVersion: 1,
  id: createStableRequirementId('requirements-session', analysis.id),
  mode: 'DETERMINISTIC',
  status: 'ACTIVE',
  turns: [
    {
      id: createStableRequirementId('requirements-turn', analysis.id),
      kind: 'DESCRIPTION',
      input: analysis.originalInput,
      analysis: structuredClone(analysis),
      createdAt: NOW,
    },
  ],
  currentAnalysis: structuredClone(analysis),
  pendingQuestionIds: analysis.clarificationQuestions.map(
    (question) => question.id
  ),
  savedAnalysisId: analysis.id,
  createdAt: NOW,
  updatedAt: NOW,
});

const assertMissing = async (filePath: string): Promise<void> => {
  await assert.rejects(
    () => access(filePath),
    (error: unknown): boolean => {
      assert.equal((error as NodeJS.ErrnoException).code, 'ENOENT');
      return true;
    }
  );
};

test('constructors and missing loads perform no file-system writes', async () => {
  await withTempDirectory(async (cwd) => {
    const analysisRepository = createFileRequirementsAnalysisRepository(cwd);
    const sessionRepository = createFileRequirementsSessionRepository(cwd);

    assert.equal(await analysisRepository.load(), null);
    assert.equal(await sessionRepository.load(), null);
    await assertMissing(getWorkspaceDir(cwd));
  });
});

test('analysis save and load validate defensively and use private pretty JSON', async () => {
  await withTempDirectory(async (cwd) => {
    const repository = createFileRequirementsAnalysisRepository(cwd);
    const analysis = createAnalysis();

    await repository.save(analysis);
    const raw = await readFile(getRequirementsAnalysisFilePath(cwd), 'utf-8');
    assert.equal(raw, `${JSON.stringify(analysis, null, 2)}\n`);

    const loaded = await repository.load();
    assert.deepEqual(loaded, analysis);
    assert.notEqual(loaded, analysis);
    assert(loaded);
    loaded.clarificationQuestions.length = 0;
    assert.deepEqual(await repository.load(), analysis);

    if (process.platform === 'linux') {
      const fileStat = await stat(getRequirementsAnalysisFilePath(cwd));
      assert.equal(fileStat.mode & 0o777, 0o600);
    }
  });
});

test('repositories use exact isolated workspace filenames', async () => {
  await withTempDirectory(async (firstCwd) => {
    await withTempDirectory(async (secondCwd) => {
      const analysis = createAnalysis();
      const session = createSession(analysis);
      await createFileRequirementsAnalysisRepository(firstCwd).save(analysis);
      await createFileRequirementsSessionRepository(firstCwd).save(session);

      assert.equal(
        getRequirementsAnalysisFilePath(firstCwd),
        path.join(firstCwd, '.orivox', 'requirements-analysis.json')
      );
      assert.equal(
        getRequirementsSessionFilePath(firstCwd),
        path.join(firstCwd, '.orivox', 'requirements-session.json')
      );
      assert.deepEqual((await readdir(getWorkspaceDir(firstCwd))).sort(), [
        REQUIREMENTS_ANALYSIS_FILE_NAME,
        REQUIREMENTS_SESSION_FILE_NAME,
      ]);
      await assertMissing(getWorkspaceDir(secondCwd));
    });
  });
});

test('save atomically replaces prior analysis without backup files', async () => {
  await withTempDirectory(async (cwd) => {
    const repository = createFileRequirementsAnalysisRepository(cwd);
    const first = createAnalysis('Design the first API architecture.');
    const replacement = createAnalysis('Design the replacement API architecture.');

    await repository.save(first);
    await repository.save(replacement);

    assert.deepEqual(await repository.load(), replacement);
    assert.deepEqual(await readdir(getWorkspaceDir(cwd)), [
      REQUIREMENTS_ANALYSIS_FILE_NAME,
    ]);
  });
});

test('clear removes only its target and is idempotent', async () => {
  await withTempDirectory(async (cwd) => {
    const analysis = createAnalysis();
    const analysisRepository = createFileRequirementsAnalysisRepository(cwd);
    const sessionRepository = createFileRequirementsSessionRepository(cwd);
    await analysisRepository.save(analysis);
    await sessionRepository.save(createSession(analysis));

    assert.equal(await analysisRepository.clear(), true);
    assert.equal(await analysisRepository.clear(), false);
    assert.deepEqual(await sessionRepository.load(), createSession(analysis));
    assert.deepEqual(await readdir(getWorkspaceDir(cwd)), [
      REQUIREMENTS_SESSION_FILE_NAME,
    ]);
  });
});

test('malformed and unsupported stored data remains unchanged with safe errors', async (t) => {
  await withTempDirectory(async (cwd) => {
    await mkdir(getWorkspaceDir(cwd));
    const filePath = getRequirementsAnalysisFilePath(cwd);
    const valid = createAnalysis();
    const cases = [
      '{ "private-description": "do not disclose"',
      `${JSON.stringify({ ...valid, schemaVersion: 2 })}\n`,
    ];

    for (const [index, contents] of cases.entries()) {
      await t.test(index === 0 ? 'malformed JSON' : 'unsupported schema', async () => {
        await writeFile(filePath, contents, 'utf-8');
        await assert.rejects(
          () => createFileRequirementsAnalysisRepository(cwd).load(),
          (error: unknown): boolean => {
            assert.ok(error instanceof Error);
            assert.match(error.message, /malformed|unsupported/i);
            assert.doesNotMatch(error.message, /private-description|do not disclose/i);
            return true;
          }
        );
        assert.equal(await readFile(filePath, 'utf-8'), contents);
      });
    }
  });
});

test('invalid saves are rejected before creating files', async () => {
  await withTempDirectory(async (cwd) => {
    const invalid = {
      ...createAnalysis(),
      unexpected: true,
    } as RequirementsAnalysis;

    await assert.rejects(
      () => createFileRequirementsAnalysisRepository(cwd).save(invalid),
      RequirementsValidationError
    );
    await assertMissing(getWorkspaceDir(cwd));
  });
});

test('failed saves clean their temporary file and lock', async () => {
  await withTempDirectory(async (cwd) => {
    await mkdir(getRequirementsAnalysisFilePath(cwd), { recursive: true });
    const markerPath = path.join(
      getRequirementsAnalysisFilePath(cwd),
      'user-data.txt'
    );
    await writeFile(markerPath, 'preserve me', 'utf-8');

    await assert.rejects(() =>
      createFileRequirementsAnalysisRepository(cwd).save(createAnalysis())
    );

    assert.equal(await readFile(markerPath, 'utf-8'), 'preserve me');
    assert.deepEqual(await readdir(getWorkspaceDir(cwd)), [
      REQUIREMENTS_ANALYSIS_FILE_NAME,
    ]);
  });
});

test('concurrent analysis writes always leave one complete valid document', async () => {
  await withTempDirectory(async (cwd) => {
    const analyses = Array.from({ length: 12 }, (_, index) =>
      createAnalysis(`Design API architecture variant ${index}.`)
    );

    await Promise.all(
      analyses.map((analysis) =>
        createFileRequirementsAnalysisRepository(cwd).save(analysis)
      )
    );

    const loaded = await createFileRequirementsAnalysisRepository(cwd).load();
    assert(loaded);
    assert.ok(analyses.some((analysis) => analysis.id === loaded.id));
    assert.deepEqual(await readdir(getWorkspaceDir(cwd)), [
      REQUIREMENTS_ANALYSIS_FILE_NAME,
    ]);
  });
});

test('session save and load preserve turns, current analysis, and pending questions', async () => {
  await withTempDirectory(async (cwd) => {
    const repository = createFileRequirementsSessionRepository(cwd);
    const session = createSession();

    await repository.save(session);
    const loaded = await repository.load();

    assert.deepEqual(loaded, session);
    assert(loaded?.currentAnalysis);
    assert.deepEqual(
      loaded.pendingQuestionIds,
      loaded.currentAnalysis.clarificationQuestions.map((question) => question.id)
    );
    assert.equal(loaded.savedAnalysisId, loaded.currentAnalysis.id);

    loaded.pendingQuestionIds.length = 0;
    assert.deepEqual(await repository.load(), session);
    assert.equal(
      (await readFile(getRequirementsSessionFilePath(cwd), 'utf-8')).endsWith(
        '\n'
      ),
      true
    );
  });
});
