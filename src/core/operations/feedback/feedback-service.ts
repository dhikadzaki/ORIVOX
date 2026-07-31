import { type CustomerFeedback, type FeedbackCluster } from './feedback-models.js';

export type FeedbackResult<T = CustomerFeedback> = Readonly<{
  ok: boolean;
  value?: T;
  values: readonly T[];
  errors: readonly { code: string; message: string }[];
}>;

const ok = <T>(value: T): FeedbackResult<T> => Object.freeze({
  ok: true, value: structuredClone(value) as T,
  values: Object.freeze([]), errors: Object.freeze([]),
});

const okList = <T>(values: readonly T[]): FeedbackResult<T> => Object.freeze({
  ok: true, values: Object.freeze(values.map((v) => structuredClone(v) as T)),
  errors: Object.freeze([]),
});

export type FeedbackService = Readonly<{
  recordFeedback(feedback: CustomerFeedback): FeedbackResult<CustomerFeedback>;
  getFeedback(id?: string): FeedbackResult<CustomerFeedback>;
  clusterFeedback(): FeedbackResult<FeedbackCluster>;
  detectDuplicate(feedback: CustomerFeedback): FeedbackResult<{ isDuplicate: boolean; similarIds: readonly string[] }>;
}>;

export const createFeedbackService = (): FeedbackService => {
  let feedbacks = Object.freeze([] as CustomerFeedback[]);

  const service: FeedbackService = Object.freeze({
    recordFeedback: (feedback): FeedbackResult<CustomerFeedback> => {
      feedbacks = Object.freeze([...feedbacks, structuredClone(feedback) as CustomerFeedback]);
      return ok(feedback);
    },
    getFeedback: (id): FeedbackResult<CustomerFeedback> => {
      if (id === undefined) return okList(feedbacks);
      const f = feedbacks.find((fb) => fb.feedbackId === id);
      if (f === undefined) return okList([]);
      return ok(f);
    },
    clusterFeedback: (): FeedbackResult<FeedbackCluster> => {
      const clusters = new Map<string, CustomerFeedback[]>();
      for (const fb of feedbacks) {
        const key = fb.affectedFeature ?? 'general';
        if (!clusters.has(key)) clusters.set(key, []);
        clusters.get(key)!.push(fb);
      }
      const result: FeedbackCluster[] = [];
      for (const [label, items] of clusters) {
        result.push(Object.freeze({
          clusterId: `cluster.${label}`,
          label,
          feedbackIds: Object.freeze(items.map((i) => i.feedbackId)),
          issuePattern: items.map((i) => i.subject).join('; '),
          count: items.length,
          metadata: Object.freeze({}),
        }));
      }
      return okList(result);
    },
    detectDuplicate: (feedback): FeedbackResult<{ isDuplicate: boolean; similarIds: readonly string[] }> => {
      const similar = feedbacks.filter(
        (fb) => fb.subject === feedback.subject && fb.affectedFeature === feedback.affectedFeature,
      );
      return ok({ isDuplicate: similar.length > 0, similarIds: Object.freeze(similar.map((s) => s.feedbackId)) });
    },
  });

  return service;
};
