import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  ARCHITECTURE_INTELLIGENCE_SCHEMA_VERSION,
  isArchitectureProjectStatus,
  isArtifactType,
  isArtifactStatus,
  isProvenanceType,
  isFactLabel,
  isArchitectureMetadata,
  createArchitectureMetadata,
  createEvidenceReference,
  createProvenanceRecord,
  deterministicArchitectureProjectId,
  deterministicArchitectureArtifactId,
  deterministicArchitectureEngagementId,
  type ProvenanceRecord,
  type EvidenceReference,
} from '../../../src/core/architecture-intelligence/index.js';

describe('Architecture Intelligence Models', () => {
  describe('schema version', () => {
    it('has a valid schema version', () => {
      assert.equal(typeof ARCHITECTURE_INTELLIGENCE_SCHEMA_VERSION, 'string');
      assert.ok(ARCHITECTURE_INTELLIGENCE_SCHEMA_VERSION.length > 0);
    });
  });

  describe('type guards', () => {
    it('isArchitectureProjectStatus validates correctly', () => {
      assert.equal(isArchitectureProjectStatus('draft'), true);
      assert.equal(isArchitectureProjectStatus('active'), true);
      assert.equal(isArchitectureProjectStatus('completed'), true);
      assert.equal(isArchitectureProjectStatus('invalid'), false);
      assert.equal(isArchitectureProjectStatus(''), false);
      assert.equal(isArchitectureProjectStatus(undefined), false);
    });

    it('isArtifactType validates correctly', () => {
      assert.equal(isArtifactType('blueprint'), true);
      assert.equal(isArtifactType('adr'), true);
      assert.equal(isArtifactType('architecture_decision'), true);
      assert.equal(isArtifactType('invalid'), false);
    });

    it('isArtifactStatus validates correctly', () => {
      assert.equal(isArtifactStatus('draft'), true);
      assert.equal(isArtifactStatus('approved'), true);
      assert.equal(isArtifactStatus('rejected'), true);
      assert.equal(isArtifactStatus('invalid'), false);
    });

    it('isProvenanceType validates correctly', () => {
      assert.equal(isProvenanceType('USER_PROVIDED'), true);
      assert.equal(isProvenanceType('MODEL_INFERRED'), true);
      assert.equal(isProvenanceType('EXTERNALLY_VERIFIED'), true);
      assert.equal(isProvenanceType('INVALID'), false);
    });

    it('isFactLabel validates correctly', () => {
      assert.equal(isFactLabel('FACT'), true);
      assert.equal(isFactLabel('ASSUMPTION'), true);
      assert.equal(isFactLabel('INFERENCE'), true);
      assert.equal(isFactLabel('RECOMMENDATION'), true);
      assert.equal(isFactLabel('DECISION'), true);
      assert.equal(isFactLabel('UNKNOWN'), true);
      assert.equal(isFactLabel('INVALID'), false);
    });
  });

  describe('ArchitectureMetadata', () => {
    it('createArchitectureMetadata returns frozen empty object by default', () => {
      const meta = createArchitectureMetadata();
      assert.deepEqual(meta, {});
      assert.equal(Object.isFrozen(meta), true);
    });

    it('createArchitectureMetadata freezes provided metadata', () => {
      const meta = createArchitectureMetadata({ key: 'value', count: 42 });
      assert.equal(meta.key, 'value');
      assert.equal(meta.count, 42);
      assert.equal(Object.isFrozen(meta), true);
    });

    it('isArchitectureMetadata validates correctly', () => {
      assert.equal(isArchitectureMetadata({ a: 1, b: 'c' }), true);
      assert.equal(isArchitectureMetadata(null), false);
      assert.equal(isArchitectureMetadata('string'), false);
      assert.equal(isArchitectureMetadata([1, 2, 3]), false);
    });
  });

  describe('EvidenceReference', () => {
    it('createEvidenceReference creates valid evidence reference', () => {
      const evidence: EvidenceReference = createEvidenceReference(
        'evt-001',
        'USER_PROVIDED',
        { sourceId: 'src-1', confidence: 0.95 }
      );
      assert.equal(evidence.id, 'evt-001');
      assert.equal(evidence.sourceType, 'USER_PROVIDED');
      assert.equal(evidence.sourceId, 'src-1');
      assert.equal(evidence.confidence, 0.95);
      assert.equal(evidence.verificationStatus, 'unverified');
      assert.equal(Object.isFrozen(evidence), true);
    });
  });

  describe('ProvenanceRecord', () => {
    it('createProvenanceRecord creates valid provenance record', () => {
      const evidence: EvidenceReference = createEvidenceReference('evt-001', 'USER_PROVIDED');
      const provenance: ProvenanceRecord = createProvenanceRecord(
        'USER_PROVIDED',
        'FACT',
        { evidence: [evidence], confidence: 0.9 }
      );
      assert.equal(provenance.provenanceType, 'USER_PROVIDED');
      assert.equal(provenance.factLabel, 'FACT');
      assert.equal(provenance.confidence, 0.9);
      assert.equal(provenance.evidence.length, 1);
      assert.equal(Object.isFrozen(provenance), true);
    });

    it('assumption label is separate from fact', () => {
      const provenance: ProvenanceRecord = createProvenanceRecord('MODEL_INFERRED', 'ASSUMPTION');
      assert.equal(provenance.factLabel, 'ASSUMPTION');
      assert.equal(provenance.provenanceType, 'MODEL_INFERRED');
    });
  });

  describe('Deterministic IDs', () => {
    it('deterministicArchitectureProjectId generates consistent IDs', () => {
      const id1 = deterministicArchitectureProjectId('My Project');
      const id2 = deterministicArchitectureProjectId('my project');
      assert.equal(id1, id2);
      assert.ok(id1.startsWith('arch.project.'));
    });

    it('deterministicArchitectureArtifactId generates version-padded IDs', () => {
      const id = deterministicArchitectureArtifactId('proj-1', 'blueprint', 1);
      assert.ok(id.includes('.v0001'));
      assert.ok(id.includes('blueprint'));
    });

    it('deterministicArchitectureEngagementId generates correct IDs', () => {
      const id = deterministicArchitectureEngagementId('proj-1', '4.4B');
      assert.ok(id.startsWith('arch.engagement.'));
      assert.ok(id.includes('4.4b'));
    });
  });
});
