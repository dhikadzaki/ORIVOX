import { qualityAttributes } from '../architecture/quality/index.js';
import { technologies } from '../architecture/technologies/index.js';
import { evaluateScope } from '../identity/index.js';
import {
  createStableRequirementId,
  finalizeRequirementsAnalysis,
  normalizeRequirementValue,
} from './requirements-analysis.js';
import type {
  AnalysisItem,
  ClarificationQuestion,
  DeterministicAnalysisOptions,
  EvidenceReference,
  RequirementItem,
  RequirementModality,
  RequirementsAnalysis,
  RequirementsAnalysisDraft,
  RequirementsSection,
} from './requirements.types.js';
import { validateRequirementsInput } from './requirements-validator.js';

type ExtractedSection = Exclude<RequirementsSection, 'scope'>;

// ─── Tokenizer ────────────────────────────────────────

interface Token {
  value: string;
  start: number;
  end: number;
}

const tokenize = (text: string, offset: number): Token[] => {
  const tokens: Token[] = [];
  const pattern = /[\p{L}\p{N}]+(?:[-'][\p{L}\p{N}]+)*/gu;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    tokens.push({
      value: match[0].normalize('NFKC').toLocaleLowerCase('en-US'),
      start: offset + match.index,
      end: offset + match.index + match[0].length,
    });
  }
  return tokens;
};

// ─── Source Unit ──────────────────────────────────────

interface SourceUnit {
  value: string;
  startOffset: number;
  endOffset: number;
  section?: ExtractedSection;
  questionRequired?: boolean;
}

interface LabelDefinition {
  section: ExtractedSection;
  pattern: RegExp;
  questionRequired?: boolean;
}

// ─── Labels (English + Indonesian) ────────────────────

const LABELS: LabelDefinition[] = [
  { section: 'projectGoal', pattern: /^(?:project\s+goal|goal|objective|tujuan(?:\s+proyek)?)\s*:\s*(.*)$/iu },
  { section: 'problemStatement', pattern: /^(?:problem(?:\s+statement)?|masalah)\s*:\s*(.*)$/iu },
  { section: 'stakeholders', pattern: /^(?:stakeholders?|pemangku\s+kepentingan)\s*:\s*(.*)$/iu },
  { section: 'actors', pattern: /^(?:actors?|aktor|pelaku)\s*:\s*(.*)$/iu },
  { section: 'functionalRequirements', pattern: /^(?:functional\s+requirements?|kebutuhan\s+fungsional|fr(?:[-\s]?\d+)?)\s*:\s*(.*)$/iu },
  { section: 'nonFunctionalRequirements', pattern: /^(?:non[-\s]?functional\s+requirements?|kebutuhan\s+non[-\s]?fungsional|quality\s+(?:attributes?|requirements?)|nfr(?:[-\s]?\d+)?)\s*:\s*(.*)$/iu },
  { section: 'businessRules', pattern: /^(?:business\s+rules?|aturan\s+bisnis|rules?)\s*:\s*(.*)$/iu },
  { section: 'constraints', pattern: /^(?:constraints?|kendala|batasan)\s*:\s*(.*)$/iu },
  { section: 'assumptions', pattern: /^(?:assumptions?|asumsi)\s*:\s*(.*)$/iu },
  { section: 'entities', pattern: /^(?:entit(?:y|ies)|entitas)\s*:\s*(.*)$/iu },
  { section: 'boundedContexts', pattern: /^(?:bounded\s+contexts?|contexts?|konteks)\s*:\s*(.*)$/iu },
  { section: 'domainEvents', pattern: /^(?:domain\s+events?|events?|kejadian)\s*:\s*(.*)$/iu },
  { section: 'risks', pattern: /^(?:risks?|risiko)\s*:\s*(.*)$/iu },
  { section: 'ambiguities', pattern: /^(?:ambiguit(?:y|ies)|ambiguitas)\s*:\s*(.*)$/iu },
  { section: 'clarificationQuestions', pattern: /^(?:required\s+questions?|pertanyaan\s+wajib)\s*:\s*(.*)$/iu, questionRequired: true },
  { section: 'clarificationQuestions', pattern: /^(?:optional\s+questions?|pertanyaan\s+pilihan)\s*:\s*(.*)$/iu, questionRequired: false },
  { section: 'clarificationQuestions', pattern: /^(?:clarification\s+)?questions?|pertanyaan\s*:\s*(.*)$/iu, questionRequired: true },
];

// ─── Vocabulary ────────────────────────────────────────

const QUALITY_VOCABULARY: readonly string[] = qualityAttributes.flatMap(
  (attr) => [attr.id, attr.name]
);
const TECHNOLOGY_VOCABULARY: readonly string[] = technologies.flatMap(
  (tech) => [tech.id, tech.name]
);

const WORD_CHARACTER = /[\p{L}\p{N}_]/u;

// ─── Free-text detection keywords ─────────────────────

const ACTOR_KEYWORDS = [
  'user', 'admin', 'administrator', 'customer', 'client', 'manager',
  'operator', 'supervisor', 'employee', 'member', 'guest', 'buyer',
  'seller', 'supplier', 'vendor', 'partner', 'student', 'teacher',
  'pengguna', 'admin', 'pelanggan', 'manajer', 'operator', 'konsumen',
  'anggota', 'tamu', 'pembeli', 'penjual', 'pemasok', 'mitra',
  'siswa', 'guru',
];

const STAKEHOLDER_KEYWORDS = [
  'team', 'department', 'division', 'committee', 'board',
  'management', 'operations', 'finance', 'marketing', 'support',
  'tim', 'departemen', 'divisi', 'manajemen', 'operasional',
  'keuangan', 'pemasaran', 'dukungan',
];

const ENTITY_INDICATORS = [
  'order', 'payment', 'invoice', 'account', 'transaction', 'product',
  'customer record', 'shipment', 'report', 'document', 'profile',
  'pesanan', 'pembayaran', 'faktur', 'akun', 'transaksi', 'produk',
  'pengiriman', 'laporan', 'dokumen', 'profil',
];

const BUSINESS_RULE_INDICATORS = [
  'only', 'unless', 'cannot', 'must not', 'may not', 'allowed',
  'hanya', 'kecuali', 'tidak boleh', 'dilarang', 'diizinkan',
];

// ─── Normalization ─────────────────────────────────────

const normalizeWorkingValue = (value: string): string =>
  value.normalize('NFKC').replace(/\s+/gu, ' ').trim();

// ─── Word-boundary term matching ──────────────────────

const containsExactTerm = (value: string, terms: readonly string[]): boolean => {
  const normalizedValue = normalizeRequirementValue(value);
  for (const rawTerm of terms) {
    const term = normalizeRequirementValue(rawTerm);
    let fromIndex = 0;
    while (fromIndex <= normalizedValue.length - term.length) {
      const index = normalizedValue.indexOf(term, fromIndex);
      if (index < 0) break;
      const before = normalizedValue[index - 1];
      const after = normalizedValue[index + term.length];
      const leftOk = !WORD_CHARACTER.test(term[0] ?? '') || before === undefined || !WORD_CHARACTER.test(before);
      const rightOk = !WORD_CHARACTER.test(term.at(-1) ?? '') || after === undefined || !WORD_CHARACTER.test(after);
      if (leftOk && rightOk) return true;
      fromIndex = index + 1;
    }
  }
  return false;
};

// ─── Source range trimming ─────────────────────────────

const trimSourceRange = (input: string, startOffset: number, endOffset: number): [number, number] => {
  let start = startOffset;
  let end = endOffset;
  while (start < end && /\s/u.test(input[start] ?? '')) start += 1;
  while (end > start && /\s/u.test(input[end - 1] ?? '')) end -= 1;
  return [start, end];
};

// ─── Sentence Splitter ─────────────────────────────────

const splitSentences = (input: string, startOffset: number, endOffset: number): SourceUnit[] => {
  const units: SourceUnit[] = [];
  let sentenceStart = startOffset;
  for (let index = startOffset; index < endOffset; index += 1) {
    const ch = input[index];
    const next = input[index + 1];
    if ((ch === '.' || ch === '?' || ch === '!') && (index + 1 === endOffset || next === undefined || /\s/u.test(next))) {
      const [start, end] = trimSourceRange(input, sentenceStart, index + 1);
      if (start < end) {
        units.push({ value: normalizeWorkingValue(input.slice(start, end)), startOffset: start, endOffset: end });
      }
      sentenceStart = index + 1;
    }
  }
  const [start, end] = trimSourceRange(input, sentenceStart, endOffset);
  if (start < end) {
    units.push({ value: normalizeWorkingValue(input.slice(start, end)), startOffset: start, endOffset: end });
  }
  return units;
};

// ─── Segment Input ─────────────────────────────────────

const segmentInput = (input: string): SourceUnit[] => {
  const units: SourceUnit[] = [];
  let lineStart = 0;
  let heading: LabelDefinition | undefined;
  while (lineStart <= input.length) {
    let lineEnd = lineStart;
    while (lineEnd < input.length && input[lineEnd] !== '\n' && input[lineEnd] !== '\r') lineEnd += 1;
    const [contentStart, contentEnd] = trimSourceRange(input, lineStart, lineEnd);
    if (contentStart === contentEnd) {
      heading = undefined;
    } else {
      let start = contentStart;
      const bulletMatch = input.slice(start, contentEnd).match(/^(?:[-*•])\s+/u);
      if (bulletMatch !== null) start += bulletMatch[0].length;
      const sourceValue = input.slice(start, contentEnd);
      const normalized = normalizeWorkingValue(sourceValue);
      let matchedLabel: LabelDefinition | undefined;
      let labeledValue = '';
      for (const label of LABELS) {
        const match = normalized.match(label.pattern);
        if (match !== null) {
          matchedLabel = label;
          labeledValue = normalizeWorkingValue(match[1] ?? '');
          break;
        }
      }
      if (matchedLabel !== undefined) {
        if (labeledValue.length === 0) {
          heading = matchedLabel;
        } else {
          units.push({ value: labeledValue, startOffset: start, endOffset: contentEnd, section: matchedLabel.section, questionRequired: matchedLabel.questionRequired });
          heading = undefined;
        }
      } else if (heading !== undefined) {
        units.push({ value: normalized, startOffset: start, endOffset: contentEnd, section: heading.section, questionRequired: heading.questionRequired });
      } else {
        units.push(...splitSentences(input, start, contentEnd));
      }
    }
    if (lineEnd >= input.length) break;
    lineStart = input[lineEnd] === '\r' && input[lineEnd + 1] === '\n' ? lineEnd + 2 : lineEnd + 1;
  }
  return units;
};

// ─── Evidence ──────────────────────────────────────────

const makeEvidence = (input: string, unit: SourceUnit): EvidenceReference => ({
  source: 'USER_INPUT',
  startOffset: unit.startOffset,
  endOffset: unit.endOffset,
  quote: input.slice(unit.startOffset, unit.endOffset),
});

const addEvidence = (item: AnalysisItem, evidence: EvidenceReference): void => {
  if (!item.provenance.evidence.some((e) => e.startOffset === evidence.startOffset && e.endOffset === evidence.endOffset)) {
    item.provenance.evidence.push(evidence);
    item.provenance.evidence.sort((a, b) => a.startOffset - b.startOffset || a.endOffset - b.endOffset);
  }
};

// ─── Add Explicit Item (label-matched → EXPLICIT 1.0) ──

const addExplicitItem = (
  items: AnalysisItem[], namespace: string, value: string, evidence: EvidenceReference
): AnalysisItem => {
  const cleaned = normalizeWorkingValue(value);
  const normalized = normalizeRequirementValue(cleaned);
  const existing = items.find((item) => normalizeRequirementValue(item.value) === normalized);
  if (existing !== undefined) { addEvidence(existing, evidence); return existing; }
  const item: AnalysisItem = {
    id: createStableRequirementId(namespace, cleaned),
    value: cleaned,
    confidence: 1.0,
    provenance: { kind: 'USER_EXPLICIT', confirmation: 'CONFIRMED', evidence: [evidence] },
  };
  items.push(item);
  return item;
};

// ─── Add Inferred Item (pattern-matched → INFERENCE configurable) ──

const addInferredItem = (
  items: AnalysisItem[], namespace: string, value: string, evidence: EvidenceReference, confidence: number
): AnalysisItem => {
  const cleaned = normalizeWorkingValue(value);
  const normalized = normalizeRequirementValue(cleaned);
  const existing = items.find((item) => normalizeRequirementValue(item.value) === normalized);
  if (existing !== undefined) { addEvidence(existing, evidence); return existing; }
  const item: AnalysisItem = {
    id: createStableRequirementId(namespace, cleaned),
    value: cleaned,
    confidence,
    provenance: { kind: 'DETERMINISTIC_INFERENCE', confirmation: 'CONFIRMED', evidence: [evidence] },
  };
  items.push(item);
  return item;
};

// ─── Free-text extraction (non-labeled sentences) ─────

const registerToken = (
  items: AnalysisItem[], token: Token, input: string, confidence: number, namespace: string
): void => {
  const cleaned = normalizeWorkingValue(token.value);
  if (cleaned.length < 2) return;
  const normalized = normalizeRequirementValue(cleaned);
  const existing = items.find((item) => normalizeRequirementValue(item.value) === normalized);
  if (existing !== undefined) return;
  const ev: EvidenceReference = {
    source: 'USER_INPUT',
    startOffset: token.start,
    endOffset: token.end,
    quote: input.slice(token.start, token.end),
  };
  items.push({
    id: createStableRequirementId(namespace, cleaned),
    value: cleaned,
    confidence,
    provenance: { kind: 'DETERMINISTIC_INFERENCE', confirmation: 'CONFIRMED', evidence: [ev] },
  });
};

const detectFreeTextActors = (
  value: string, offset: number, input: string, confidence: number, actors: AnalysisItem[]
): void => {
  const tokens = tokenize(value, offset);
  for (const token of tokens) {
    if (containsExactTerm(token.value, ACTOR_KEYWORDS)) {
      registerToken(actors, token, input, confidence, 'actor');
    }
  }
};

const detectFreeTextStakeholders = (
  value: string, offset: number, input: string, confidence: number, stakeholders: AnalysisItem[]
): void => {
  const tokens = tokenize(value, offset);
  for (const token of tokens) {
    if (containsExactTerm(token.value, STAKEHOLDER_KEYWORDS)) {
      registerToken(stakeholders, token, input, confidence, 'stakeholder');
    }
  }
};

const detectFreeTextEntities = (
  value: string, offset: number, input: string, confidence: number, entities: AnalysisItem[]
): void => {
  const tokens = tokenize(value, offset);
  for (const token of tokens) {
    if (containsExactTerm(token.value, ENTITY_INDICATORS)) {
      registerToken(entities, token, input, confidence, 'entity');
    }
  }
};

const detectFreeTextBusinessRules = (
  value: string, offset: number, confidence: number, rules: AnalysisItem[]
): void => {
  if (containsExactTerm(value, BUSINESS_RULE_INDICATORS)) {
    const ev: EvidenceReference = { source: 'USER_INPUT', startOffset: offset, endOffset: offset + value.length, quote: value };
    addInferredItem(rules, 'business-rule', value, ev, confidence);
  }
};

// ─── Modality Detection ────────────────────────────────

const detectModality = (value: string): RequirementModality => {
  const match = value.match(/\b(must|shall|should|may|harus)\b/iu);
  switch (match?.[1]?.toLocaleLowerCase('en-US')) {
    case 'must': case 'shall': case 'harus': return 'MUST';
    case 'should': return 'SHOULD';
    case 'may': return 'MAY';
    default: return 'UNSPECIFIED';
  }
};

// ─── Add Requirement (explicit or inferred) ────────────

const addRequirement = (
  items: RequirementItem[], namespace: string, value: string, evidence: EvidenceReference, confidence: number, provenanceKind: 'USER_EXPLICIT' | 'DETERMINISTIC_INFERENCE'
): RequirementItem => {
  const cleaned = normalizeWorkingValue(value);
  const normalized = normalizeRequirementValue(cleaned);
  const existing = items.find((item) => normalizeRequirementValue(item.value) === normalized);
  if (existing !== undefined) { addEvidence(existing, evidence); return existing; }
  const item: RequirementItem = {
    id: createStableRequirementId(namespace, cleaned),
    value: cleaned,
    confidence,
    provenance: { kind: provenanceKind, confirmation: 'CONFIRMED', evidence: [evidence] },
    modality: detectModality(cleaned),
    actorRefs: [],
    entityRefs: [],
  };
  items.push(item);
  return item;
};

// ─── Main Entry Point ─────────────────────────────────

export const analyzeRequirementsDeterministically = (
  input: string,
  options: DeterministicAnalysisOptions = {}
): RequirementsAnalysis => {
  const INFERENCE_CONF = options.inferenceConfidence ?? 0.7;
  const originalInput = validateRequirementsInput(input);
  const scopeEvaluation = evaluateScope(originalInput);
  const emptyDraft: RequirementsAnalysisDraft = { originalInput, scopeEvaluation, mode: options.mode ?? 'DETERMINISTIC' };

  if (scopeEvaluation.classification === 'UNSUPPORTED') {
    return finalizeRequirementsAnalysis(emptyDraft, { now: options.now, mode: options.mode });
  }

  // Section accumulators
  const projectGoals: AnalysisItem[] = [];
  const problemStatements: AnalysisItem[] = [];
  const stakeholders: AnalysisItem[] = [];
  const actors: AnalysisItem[] = [];
  const functionalRequirements: RequirementItem[] = [];
  const nonFunctionalRequirements: RequirementItem[] = [];
  const businessRules: AnalysisItem[] = [];
  const constraints: AnalysisItem[] = [];
  const assumptions: AnalysisItem[] = [];
  const entities: AnalysisItem[] = [];
  const boundedContexts: AnalysisItem[] = [];
  const domainEvents: AnalysisItem[] = [];
  const risks: AnalysisItem[] = [];
  const ambiguities: AnalysisItem[] = [];
  const clarificationQuestions: ClarificationQuestion[] = [];

  const addList = (target: AnalysisItem[], namespace: string, raw: string, input: string, unitOffset: number): void => {
    for (const part of raw.split(/\s*[,;]\s*/u).map(normalizeWorkingValue).filter(Boolean)) {
      const idx = input.indexOf(part, unitOffset);
      const ev: EvidenceReference = {
        source: 'USER_INPUT',
        startOffset: idx >= 0 ? idx : unitOffset,
        endOffset: idx >= 0 ? idx + part.length : unitOffset + part.length,
        quote: part,
      };
      addExplicitItem(target, namespace, part, ev);
    }
  };

  const addQuestion = (items: ClarificationQuestion[], value: string, evidence: EvidenceReference, required: boolean): void => {
    const cleaned = normalizeWorkingValue(value);
    const normalized = normalizeRequirementValue(cleaned);
    const existing = items.find((item) => normalizeRequirementValue(item.value) === normalized);
    if (existing !== undefined) { addEvidence(existing, evidence); existing.required ||= required; return; }
    items.push({
      id: createStableRequirementId('question', `user:${cleaned}`),
      value: cleaned,
      confidence: 1.0,
      provenance: { kind: 'USER_EXPLICIT', confirmation: 'CONFIRMED', evidence: [evidence] },
      required,
      section: 'clarificationQuestions',
    });
  };

  // ─── Process each segment ───────────────────────────

  for (const unit of segmentInput(originalInput)) {
    const evidence = makeEvidence(originalInput, unit);
    const value = unit.value;

    // Label-based extraction
    switch (unit.section) {
      case 'projectGoal':
        addExplicitItem(projectGoals, 'project-goal', value, evidence);
        continue;
      case 'problemStatement':
        addExplicitItem(problemStatements, 'problem-statement', value, evidence);
        continue;
      case 'stakeholders':
        addList(stakeholders, 'stakeholder', value, originalInput, unit.startOffset);
        continue;
      case 'actors':
        addList(actors, 'actor', value, originalInput, unit.startOffset);
        continue;
      case 'functionalRequirements':
        addRequirement(functionalRequirements, 'functional-requirement', value, evidence, 1.0, 'USER_EXPLICIT');
        continue;
      case 'nonFunctionalRequirements':
        addRequirement(nonFunctionalRequirements, 'non-functional-requirement', value, evidence, 1.0, 'USER_EXPLICIT');
        continue;
      case 'businessRules':
        addExplicitItem(businessRules, 'business-rule', value, evidence);
        continue;
      case 'constraints':
        addExplicitItem(constraints, 'constraint', value, evidence);
        continue;
      case 'assumptions':
        addExplicitItem(assumptions, 'assumption', value, evidence);
        continue;
      case 'entities':
        addList(entities, 'entity', value, originalInput, unit.startOffset);
        continue;
      case 'boundedContexts':
        addList(boundedContexts, 'bounded-context', value, originalInput, unit.startOffset);
        continue;
      case 'domainEvents':
        addExplicitItem(domainEvents, 'domain-event', value, evidence);
        continue;
      case 'risks':
        addExplicitItem(risks, 'risk', value, evidence);
        continue;
      case 'ambiguities':
        addExplicitItem(ambiguities, 'ambiguity', value, evidence);
        continue;
      case 'clarificationQuestions':
        addQuestion(clarificationQuestions, value, evidence, unit.questionRequired ?? true);
        continue;
      default:
        break;
    }

    // ─── Free-text extraction ─────────────────────────

    const offset = unit.startOffset;
    const hasModality = /\b(?:must|shall|should|may|harus)\b/iu.test(value);
    const hasQuality = containsExactTerm(value, QUALITY_VOCABULARY);
    const hasTech = containsExactTerm(value, TECHNOLOGY_VOCABULARY);

    // Goal / design intent
    if (/^(?:please\s+)?(?:design|build|create|develop|implement|architect|buat|bangun|kembangkan)\b/iu.test(value)) {
      addInferredItem(projectGoals, 'project-goal', value, evidence, INFERENCE_CONF);
    }

    // Problem
    if (/^(?:the\s+)?problem\s+is\b|ada\s+masalah|masalahnya\b/iu.test(value)) {
      addInferredItem(problemStatements, 'problem-statement', value, evidence, INFERENCE_CONF);
    }

    // Assumption
    if (/^(?:assume|assuming|asumsi|diasumsikan)\b/iu.test(value)) {
      addInferredItem(assumptions, 'assumption', value, evidence, INFERENCE_CONF);
    }

    // Risk
    if (/^(?:risk\b|there\s+is\s+(?:a\s+)?risk\b|risiko)\b/iu.test(value)) {
      addInferredItem(risks, 'risk', value, evidence, INFERENCE_CONF);
    }

    // Business rule (detected from non-labeled text)
    detectFreeTextBusinessRules(value, offset, INFERENCE_CONF, businessRules);

    // Requirement with modality
    if (hasModality) {
      addRequirement(
        hasQuality ? nonFunctionalRequirements : functionalRequirements,
        hasQuality ? 'non-functional-requirement' : 'functional-requirement',
        value, evidence, INFERENCE_CONF, 'DETERMINISTIC_INFERENCE'
      );
    } else if (hasQuality && /\b(?:required|requirement|target|objective|diperlukan|kebutuhan|target)\b/iu.test(value)) {
      addRequirement(nonFunctionalRequirements, 'non-functional-requirement', value, evidence, INFERENCE_CONF, 'DETERMINISTIC_INFERENCE');
    }

    // Technology constraint
    if (hasTech && /\b(?:use|using|built\s+with|technology|stack|runtime|database|broker|deploy(?:ed|ment)?\s+on|menggunakan|pakai|teknologi)\b/iu.test(value)) {
      addInferredItem(constraints, 'constraint', value, evidence, INFERENCE_CONF);
    }

    // Free-text actors, stakeholders, entities
    detectFreeTextActors(value, offset, originalInput, INFERENCE_CONF * 0.8, actors);
    detectFreeTextStakeholders(value, offset, originalInput, INFERENCE_CONF * 0.8, stakeholders);
    detectFreeTextEntities(value, offset, originalInput, INFERENCE_CONF * 0.8, entities);
  }

  // ─── Cross-reference actors and entities ────────────

  const allRequirements = [...functionalRequirements, ...nonFunctionalRequirements];
  for (const req of allRequirements) {
    req.actorRefs = actors.filter((a) => containsExactTerm(req.value, [a.value])).map((a) => a.id).sort();
    req.entityRefs = entities.filter((e) => containsExactTerm(req.value, [e.value])).map((e) => e.id).sort();
  }

  // ─── Finalize ───────────────────────────────────────

  return finalizeRequirementsAnalysis(
    {
      originalInput,
      scopeEvaluation,
      projectGoal: projectGoals[0] ?? null,
      problemStatement: problemStatements[0] ?? null,
      stakeholders,
      actors,
      functionalRequirements,
      nonFunctionalRequirements,
      businessRules,
      constraints,
      assumptions,
      entities,
      boundedContexts,
      domainEvents,
      risks,
      ambiguities,
      clarificationQuestions,
      mode: options.mode ?? 'DETERMINISTIC',
    },
    { now: options.now, mode: options.mode }
  );
};
