export const FEEDBACK_SCHEMA_VERSION = '1.0';

export type FeedbackSource = 'support' | 'survey' | 'review' | 'interview' | 'in_app' | 'bug_report' | 'feature_request' | 'incident_report' | 'internal_team';
export type FeedbackType = 'complaint' | 'suggestion' | 'bug' | 'question' | 'praise' | 'incident';
export type SentimentCandidate = 'positive' | 'neutral' | 'negative' | 'mixed';

export type FeedbackMetadataValue = string | number | boolean | null;
export type FeedbackMetadata = Readonly<Record<string, FeedbackMetadataValue>>;

export type CustomerFeedback = Readonly<{
  schemaVersion: typeof FEEDBACK_SCHEMA_VERSION;
  feedbackId: string;
  source: FeedbackSource;
  type: FeedbackType;
  sentiment: SentimentCandidate;
  urgency: number;
  severity: 'low' | 'medium' | 'high' | 'critical';
  subject: string;
  body: string;
  affectedFeature?: string;
  affectedService?: string;
  affectedVersion?: string;
  customerSegment?: string;
  evidenceRef: string;
  receivedAt: string;
  metadata: FeedbackMetadata;
}>;

export type FeedbackCluster = Readonly<{
  clusterId: string;
  label: string;
  feedbackIds: readonly string[];
  issuePattern: string;
  featureRequestPattern?: string;
  count: number;
  metadata: FeedbackMetadata;
}>;
