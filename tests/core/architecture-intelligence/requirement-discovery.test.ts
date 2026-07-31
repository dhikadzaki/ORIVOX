import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { tmpdir } from 'node:os';

import { createFileRequirementCandidateRepository } from '../../../src/infrastructure/architecture/file-requirement-candidate-repository.js';
import { createRequirementDiscoveryService, validateCandidateInput } from '../../../src/core/architecture-intelligence/requirement-discovery/service.js';
import { isRequirementDiscoveryType, isRequirementCandidateStatus, deterministicRequirementCandidateId } from '../../../src/core/architecture-intelligence/requirement-discovery/types.js';
import { runAllDetections, detectAmbiguity, detectMissingDetail } from '../../../src/core/architecture-intelligence/requirement-discovery/detection.js';
import type { RequirementCandidate } from '../../../src/core/architecture-intelligence/requirement-discovery/types.js';
import { REQUIREMENT_DISCOVERY_SCHEMA_VERSION } from '../../../src/core/architecture-intelligence/requirement-discovery/types.js';

const PROJECT_ID = 'arch.project.test-req';

const sampleCandidate = (overrides: Partial<RequirementCandidate> = {}): RequirementCandidate => Object.freeze({
  schemaVersion: REQUIREMENT_DISCOVERY_SCHEMA_VERSION,
  candidateId: 'req.candidate.test',
  projectId: PROJECT_ID,
  type: 'FUNCTIONAL',
  status: 'raw',
  priority: 'medium',
  title: 'User Authentication',
  description: 'The system must authenticate users using email and password.',
  ingestionSource: 'raw_input',
  relations: Object.freeze([]),
  detections: Object.freeze([]),
  tags: Object.freeze(['auth']),
  version: 1,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  metadata: Object.freeze({}),
  ...overrides,
});

describe('Requirement Discovery', () => {
  describe('validateCandidateInput', () => {
    it('passes for valid input', () => {
      const result = validateCandidateInput({
        projectId: 'proj-1',
        title: 'Auth',
        description: 'System must authenticate users',
        type: 'FUNCTIONAL',
      });
      assert.equal(result.valid, true);
      assert.equal(result.issues.length, 0);
    });

    it('fails for missing projectId', () => {
      const result = validateCandidateInput({
        projectId: '',
        title: 'Auth',
        description: 'Desc',
        type: 'FUNCTIONAL',
      });
      assert.equal(result.valid, false);
    });

    it('fails for empty title', () => {
      const result = validateCandidateInput({
        projectId: 'proj-1',
        title: '',
        description: 'Desc',
        type: 'FUNCTIONAL',
      });
      assert.equal(result.valid, false);
    });

    it('fails for invalid type', () => {
      const result = validateCandidateInput({
        projectId: 'proj-1',
        title: 'Auth',
        description: 'Desc',
        type: 'INVALID' as never,
      });
      assert.equal(result.valid, false);
    });
  });

  describe('type guards', () => {
    it('isRequirementDiscoveryType validates all types', () => {
      assert.equal(isRequirementDiscoveryType('FUNCTIONAL'), true);
      assert.equal(isRequirementDiscoveryType('NON_FUNCTIONAL'), true);
      assert.equal(isRequirementDiscoveryType('SECURITY'), true);
      assert.equal(isRequirementDiscoveryType('ASSUMPTION'), true);
      assert.equal(isRequirementDiscoveryType('INVALID'), false);
    });

    it('isRequirementCandidateStatus validates statuses', () => {
      assert.equal(isRequirementCandidateStatus('raw'), true);
      assert.equal(isRequirementCandidateStatus('candidate'), true);
      assert.equal(isRequirementCandidateStatus('confirmed'), true);
      assert.equal(isRequirementCandidateStatus('approved'), true);
      assert.equal(isRequirementCandidateStatus('rejected'), true);
      assert.equal(isRequirementCandidateStatus('superseded'), true);
      assert.equal(isRequirementCandidateStatus('invalid'), false);
    });
  });

  describe('deterministic IDs', () => {
    it('generates consistent candidate IDs', () => {
      const id = deterministicRequirementCandidateId('proj-1', 'FUNCTIONAL', 1);
      assert.ok(id.startsWith('req.candidate.'));
      assert.ok(id.includes('functional'));
    });
  });

  describe('detectAmbiguity', () => {
    it('detects vague terms', () => {
      const candidate = sampleCandidate({ description: 'The system should be fast and efficient.' });
      const result = detectAmbiguity(candidate);
      assert.ok(result.issues.length > 0);
      assert.ok(result.issues.some(i => i.issueType === 'ambiguity'));
    });

    it('passes clear requirements', () => {
      const candidate = sampleCandidate({ description: 'The system must process 1000 transactions per second with p99 latency under 200ms.' });
      const result = detectAmbiguity(candidate);
      const ambiguityIssues = result.issues.filter(i => i.issueType === 'ambiguity');
      const shortDescIssue = ambiguityIssues.filter(i => i.evidence.includes('Description length'));
      assert.equal(shortDescIssue.length, 0);
    });
  });

  describe('detectMissingDetail', () => {
    it('detects missing description', () => {
      const candidate = sampleCandidate({ description: '' });
      const result = detectMissingDetail(candidate);
      assert.ok(result.issues.some(i => i.issueType === 'missing_detail'));
    });

    it('detects missing quantitative criteria for non-functional', () => {
      const candidate = sampleCandidate({
        type: 'NON_FUNCTIONAL',
        title: 'Performance',
        description: 'The system should be performant.',
      });
      const result = detectMissingDetail(candidate);
      assert.ok(result.issues.some(i => i.issueType === 'missing_detail'));
    });
  });

  describe('runAllDetections', () => {
    it('runs all detection engines', () => {
      const candidate = sampleCandidate({ description: 'something nice and fast' });
      const result = runAllDetections(candidate, { candidates: Object.freeze([]), existingRelations: Object.freeze([]) });
      assert.ok(result.issues.length > 0);
    });
  });
});

describe('RequirementDiscoveryService (integration)', () => {
  let tmpDir: string;
  let service: ReturnType<typeof createRequirementDiscoveryService>;

  before(async () => {
    tmpDir = path.join(tmpdir(), `orivox-test-req-disc-${Date.now()}`);
    await fs.mkdir(tmpDir, { recursive: true });
    const repo = createFileRequirementCandidateRepository(tmpDir);
    service = createRequirementDiscoveryService(repo);
  });

  after(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it('ingests raw input and creates candidate', async () => {
    const candidate = await service.ingestRaw({
      projectId: PROJECT_ID,
      title: 'User Login',
      description: 'The system must provide user login with email and password.',
      type: 'FUNCTIONAL',
      priority: 'high',
      tags: ['auth', 'security'],
    });
    assert.equal(candidate.projectId, PROJECT_ID);
    assert.equal(candidate.title, 'User Login');
    assert.equal(candidate.status, 'raw');
    assert.equal(candidate.type, 'FUNCTIONAL');
    assert.equal(candidate.priority, 'high');
    assert.ok(candidate.candidateId.startsWith('req.candidate.'));
    assert.equal(candidate.ingestionSource, 'raw_input');
  });

  it('ingests a second candidate', async () => {
    const candidate = await service.ingestRaw({
      projectId: PROJECT_ID,
      title: 'Performance Requirement',
      description: 'The system must handle 10000 concurrent users.',
      type: 'NON_FUNCTIONAL',
      priority: 'critical',
    });
    assert.equal(candidate.type, 'NON_FUNCTIONAL');
    assert.equal(candidate.priority, 'critical');
  });

  it('lists candidates by project', async () => {
    const candidates = await service.listByProject(PROJECT_ID);
    assert.equal(candidates.length, 2);
  });

  it('confirms a candidate and runs detections', async () => {
    const candidates = await service.listByProject(PROJECT_ID);
    const first = candidates[0];
    const confirmed = await service.confirmCandidate(first.candidateId);
    assert.notEqual(confirmed, null);
    assert.equal(confirmed!.status, 'confirmed');
  });

  it('approves a candidate', async () => {
    const candidates = await service.listByProject(PROJECT_ID);
    const first = candidates[0];
    const approved = await service.approveCandidate(first.candidateId);
    assert.notEqual(approved, null);
    assert.equal(approved!.status, 'approved');
  });

  it('gets a candidate by ID', async () => {
    const candidates = await service.listByProject(PROJECT_ID);
    const first = candidates[0];
    const loaded = await service.getCandidate(first.candidateId);
    assert.notEqual(loaded, null);
    assert.equal(loaded!.candidateId, first.candidateId);
  });

  it('returns null for unknown candidate', async () => {
    const loaded = await service.getCandidate('req.candidate.nonexistent');
    assert.equal(loaded, null);
  });

  it('rejects a candidate', async () => {
    const candidates = await service.listByProject(PROJECT_ID);
    const last = candidates[candidates.length - 1];
    const rejected = await service.rejectCandidate(last.candidateId);
    assert.notEqual(rejected, null);
    assert.equal(rejected!.status, 'rejected');
  });

  it('runs detectIssues on a candidate', async () => {
    const candidate = await service.ingestRaw({
      projectId: PROJECT_ID,
      title: 'Vague Req',
      description: 'The system should be nice and easy to use.',
      type: 'FUNCTIONAL',
    });
    const detected = await service.detectIssues(candidate.candidateId);
    assert.notEqual(detected, null);
    assert.ok(detected!.detections.length > 0);
    assert.ok(detected!.detections.some(d => d.issueType === 'ambiguity'));
  });
});
