import type {
  AnalysisItem,
  ClarificationQuestion,
  RequirementsAnalysis,
  RequirementsSession,
} from '../core/requirements/index.js';

const ANSI_PATTERN = /\u001B(?:\[[0-?]*[ -/]*[@-~]|\][^\u0007]*(?:\u0007|\u001B\\))/gu;
const UNSAFE_CONTROLS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/gu;

export const sanitizeRequirementsOutput = (value: string): string =>
  value.replace(ANSI_PATTERN, '').replace(UNSAFE_CONTROLS, '');

const confidence = (value: number): string => `${Math.round(value * 100)}%`;

const itemLine = (item: AnalysisItem, index: number): string => {
  const marker = item.provenance.confirmation === 'CONFIRMED' ? 'confirmed' : 'unconfirmed';
  const source =
    item.provenance.kind === 'AI_SUGGESTION'
      ? `${item.provenance.kind}:${item.provenance.provider ?? 'unknown'}${item.provenance.model ? `/${item.provenance.model}` : ''}`
      : item.provenance.kind;
  return `${index + 1}. ${sanitizeRequirementsOutput(item.value)} [${marker}; ${sanitizeRequirementsOutput(source)}; ${confidence(item.confidence)}]`;
};

const terminalSection = (
  title: string,
  items: readonly AnalysisItem[]
): string[] => [
  '',
  title,
  '─'.repeat(Math.min(72, Math.max(12, title.length))),
  ...(items.length === 0
    ? ['None established.']
    : items.map((item, index) => itemLine(item, index))),
];

export const renderRequirementsTerminal = (
  analysis: RequirementsAnalysis,
  warnings: readonly string[] = []
): string => {
  const lines = [
    'Requirements Analysis',
    '═'.repeat(72),
    `Status: ${analysis.status}`,
    `Confidence: ${confidence(analysis.confidence)}`,
    `Mode: ${analysis.mode}`,
    `Analysis ID: ${analysis.id}`,
    ...terminalSection(
      'Project Goal',
      analysis.projectGoal === null ? [] : [analysis.projectGoal]
    ),
    ...terminalSection(
      'Problem Statement',
      analysis.problemStatement === null ? [] : [analysis.problemStatement]
    ),
    ...terminalSection('Stakeholders', analysis.stakeholders),
    ...terminalSection('Actors', analysis.actors),
    ...terminalSection('Functional Requirements', analysis.functionalRequirements),
    ...terminalSection(
      'Non-Functional Requirements',
      analysis.nonFunctionalRequirements
    ),
    ...terminalSection('Business Rules', analysis.businessRules),
    ...terminalSection('Constraints', analysis.constraints),
    ...terminalSection('Assumptions', analysis.assumptions),
    ...terminalSection('Entities', analysis.entities),
    ...terminalSection('Bounded Contexts', analysis.boundedContexts),
    ...terminalSection('Domain Events', analysis.domainEvents),
    ...terminalSection('Risks', analysis.risks),
    ...terminalSection('Ambiguities', analysis.ambiguities),
    ...terminalSection(
      'Clarification Questions',
      analysis.clarificationQuestions
    ),
  ];
  if (warnings.length > 0) {
    lines.push('', 'Warnings', '────────────');
    warnings.forEach((warning) => lines.push(`- ${sanitizeRequirementsOutput(warning)}`));
  }
  lines.push(
    '',
    `Provenance: ${analysis.provenanceSummary.byKind.USER_EXPLICIT} explicit, ${analysis.provenanceSummary.byKind.DETERMINISTIC_INFERENCE} deterministic inference, ${analysis.provenanceSummary.byKind.AI_SUGGESTION} AI suggestion(s)`
  );
  return `${lines.join('\n')}\n`;
};

const escapeMarkdown = (value: string): string =>
  sanitizeRequirementsOutput(value)
    .replace(/&/gu, '&amp;')
    .replace(/</gu, '&lt;')
    .replace(/>/gu, '&gt;');

const markdownSection = (
  title: string,
  items: readonly AnalysisItem[]
): string[] => [
  `## ${title}`,
  '',
  ...(items.length === 0
    ? ['_None established._']
    : items.map(
        (item) => {
          const source =
            item.provenance.kind === 'AI_SUGGESTION'
              ? `${item.provenance.kind}:${item.provenance.provider ?? 'unknown'}${item.provenance.model ? `/${item.provenance.model}` : ''}`
              : item.provenance.kind;
          return `- ${escapeMarkdown(item.value)} _(${item.provenance.confirmation.toLocaleLowerCase('en-US')}, ${escapeMarkdown(source)}, ${confidence(item.confidence)})_`;
        }
      )),
  '',
];

export const renderRequirementsMarkdown = (
  analysis: RequirementsAnalysis
): string =>
  `${[
    '# Requirements Analysis',
    '',
    `- Status: ${analysis.status}`,
    `- Confidence: ${confidence(analysis.confidence)}`,
    `- Mode: ${analysis.mode}`,
    `- Schema version: ${analysis.schemaVersion}`,
    '',
    ...markdownSection(
      'Project Goal',
      analysis.projectGoal === null ? [] : [analysis.projectGoal]
    ),
    ...markdownSection(
      'Problem Statement',
      analysis.problemStatement === null ? [] : [analysis.problemStatement]
    ),
    ...markdownSection('Stakeholders', analysis.stakeholders),
    ...markdownSection('Actors', analysis.actors),
    ...markdownSection('Functional Requirements', analysis.functionalRequirements),
    ...markdownSection(
      'Non-Functional Requirements',
      analysis.nonFunctionalRequirements
    ),
    ...markdownSection('Business Rules', analysis.businessRules),
    ...markdownSection('Constraints', analysis.constraints),
    ...markdownSection('Assumptions', analysis.assumptions),
    ...markdownSection('Entities', analysis.entities),
    ...markdownSection('Bounded Contexts', analysis.boundedContexts),
    ...markdownSection('Domain Events', analysis.domainEvents),
    ...markdownSection('Risks', analysis.risks),
    ...markdownSection('Ambiguities', analysis.ambiguities),
    ...markdownSection('Clarification Questions', analysis.clarificationQuestions),
  ].join('\n').trimEnd()}\n`;

export const renderRequirementsJson = (
  analysis: RequirementsAnalysis
): string => `${JSON.stringify(analysis, null, 2)}\n`;

export const renderQuestionsTerminal = (
  questions: readonly ClarificationQuestion[]
): string => {
  if (questions.length === 0) return 'No clarification questions remain.\n';
  return `${questions
    .map(
      (question, index) =>
        `${index + 1}. [${question.required ? 'required' : 'optional'}] ${sanitizeRequirementsOutput(question.value)}`
    )
    .join('\n')}\n`;
};

export const renderSessionStatus = (session: RequirementsSession): string => {
  const analysis = session.currentAnalysis;
  return [
    `Session: ${session.id}`,
    `Mode: ${session.mode}`,
    `Status: ${session.status}`,
    `Turns: ${session.turns.length}`,
    `Analysis: ${analysis?.status ?? 'not started'}`,
    `Open questions: ${session.pendingQuestionIds.length}`,
    `Saved analysis: ${session.savedAnalysisId ?? 'no'}`,
  ].join('\n');
};
