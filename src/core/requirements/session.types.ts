import type { RequirementsAnalysis } from './requirements.types.js';

export type RequirementsSessionMode = 'DETERMINISTIC' | 'AI_ALLOWED';

export type RequirementsSessionStatus = 'ACTIVE' | 'COMPLETE';

export type RequirementsSessionTurnKind = 'DESCRIPTION' | 'ANSWER';

export interface RequirementsSessionTurn {
  id: string;
  kind: RequirementsSessionTurnKind;
  input: string;
  questionId?: string;
  analysis: RequirementsAnalysis;
  createdAt: string;
}

export interface RequirementsSession {
  schemaVersion: 1;
  id: string;
  mode: RequirementsSessionMode;
  status: RequirementsSessionStatus;
  turns: RequirementsSessionTurn[];
  currentAnalysis: RequirementsAnalysis | null;
  pendingQuestionIds: string[];
  savedAnalysisId?: string;
  createdAt: string;
  updatedAt: string;
}
