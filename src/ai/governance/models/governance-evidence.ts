export type GovernanceEvidenceSource =
  | 'timeline'
  | 'metrics'
  | 'diagnostics'
  | 'execution_report'
  | 'policy'
  | 'validator'
  | 'governance_engine';

export type GovernanceEvidence = Readonly<{
  id: string;
  source: GovernanceEvidenceSource;
  ref: string;
  label: string;
  value?: string | number | boolean;
  unit?: string;
  safe: boolean;
}>;
