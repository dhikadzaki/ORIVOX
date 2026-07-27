export interface KnowledgeValidationIssue {
  code: string;
  path: string;
  message: string;
}

export interface KnowledgeValidationResult {
  valid: boolean;
  issues: KnowledgeValidationIssue[];
}
