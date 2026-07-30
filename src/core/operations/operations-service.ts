import type {
  Anomaly,
  Incident, IncidentStatus,
  RootCauseHypothesis,
  PostIncidentReview, PostIncidentActionItem,
  RemediationCandidate,
  FeatureFlag,
  Experiment, ExperimentResult,
  EvolutionProposal,
  MaintenanceCandidate, MaintenanceType,
  CostRecord,
  SecuritySignal,
  PrivacySignal,
  Portfolio,
  Simulation,
} from './models.js';

export type OpsResult<T = unknown> = Readonly<{
  ok: boolean;
  value?: T;
  values: readonly T[];
  errors: readonly { code: string; message: string }[];
}>;

const ok = <T>(value: T): OpsResult<T> => Object.freeze({
  ok: true, value: structuredClone(value) as T,
  values: Object.freeze([]), errors: Object.freeze([]),
});

const okList = <T>(values: readonly T[]): OpsResult<T> => Object.freeze({
  ok: true, values: Object.freeze(values.map((v) => structuredClone(v) as T)),
  errors: Object.freeze([]),
});

const fail = (code: string, message: string): OpsResult<never> => Object.freeze({
  ok: false, values: Object.freeze([]),
  errors: Object.freeze([{ code, message }]),
});

export type OpsService = Readonly<{
  /* Anomaly (4.6H) */
  recordAnomaly(a: Anomaly): OpsResult<Anomaly>;
  listAnomalies(serviceId?: string): OpsResult<Anomaly>;

  /* Incident (4.6I) */
  createIncident(i: Incident): OpsResult<Incident>;
  updateIncidentStatus(id: string, s: IncidentStatus, t: string): OpsResult<Incident>;
  listIncidents(status?: IncidentStatus): OpsResult<Incident>;

  /* Root Cause (4.6J) */
  proposeHypothesis(h: RootCauseHypothesis): OpsResult<RootCauseHypothesis>;
  confirmHypothesis(id: string): OpsResult<RootCauseHypothesis>;

  /* Post-Incident Review (4.6L) */
  createReview(r: PostIncidentReview): OpsResult<PostIncidentReview>;
  getReview(reviewId: string): OpsResult<PostIncidentReview>;
  completeReview(id: string, completedAt: string): OpsResult<PostIncidentReview>;
  listReviews(incidentId?: string): OpsResult<PostIncidentReview>;
  addActionItem(reviewId: string, action: PostIncidentActionItem): OpsResult<PostIncidentActionItem>;

  /* Remediation (4.6K) */
  proposeRemediation(r: RemediationCandidate): OpsResult<RemediationCandidate>;
  listRemediations(incidentId?: string): OpsResult<RemediationCandidate>;

  /* Feature Flag (4.6M) */
  createFlag(f: FeatureFlag): OpsResult<FeatureFlag>;
  evaluateFlag(flagId: string): OpsResult<boolean>;

  /* Experiment (4.6N) */
  createExperiment(e: Experiment): OpsResult<Experiment>;
  updateExperimentResult(id: string, result: ExperimentResult, confidence: number): OpsResult<Experiment>;

  /* Maintenance (4.6P) */
  proposeMaintenance(m: MaintenanceCandidate): OpsResult<MaintenanceCandidate>;
  listMaintenance(type?: MaintenanceType): OpsResult<MaintenanceCandidate>;

  /* Cost (4.6Q) */
  recordCost(c: CostRecord): OpsResult<CostRecord>;
  listCosts(serviceId?: string): OpsResult<CostRecord>;

  /* Security (4.6R) */
  recordSecuritySignal(s: SecuritySignal): OpsResult<SecuritySignal>;
  listSecuritySignals(): OpsResult<SecuritySignal>;

  /* Privacy (4.6S) */
  recordPrivacySignal(s: PrivacySignal): OpsResult<PrivacySignal>;

  /* Evolution (4.6T) */
  proposeEvolution(p: EvolutionProposal): OpsResult<EvolutionProposal>;

  /* Portfolio (4.6V) */
  createPortfolio(p: Portfolio): OpsResult<Portfolio>;

  /* Simulation (4.6W) */
  recordSimulation(s: Simulation): OpsResult<Simulation>;
}>;

export const createOpsService = (): OpsService => {
  let anomalies = Object.freeze([] as Anomaly[]);
  let incidents = Object.freeze([] as Incident[]);
  let hypotheses = Object.freeze([] as RootCauseHypothesis[]);
  let remediations = Object.freeze([] as RemediationCandidate[]);
  let flags = Object.freeze([] as FeatureFlag[]);
  let experiments = Object.freeze([] as Experiment[]);
  let maintenances = Object.freeze([] as MaintenanceCandidate[]);
  let costs = Object.freeze([] as CostRecord[]);
  let securitySignals = Object.freeze([] as SecuritySignal[]);
  let privacySignals = Object.freeze([] as PrivacySignal[]);
  let evolutions = Object.freeze([] as EvolutionProposal[]);
  let portfolios = Object.freeze([] as Portfolio[]);
  let reviews = Object.freeze([] as PostIncidentReview[]);
  let simulations = Object.freeze([] as Simulation[]);

  const service: OpsService = Object.freeze({
    recordAnomaly: (a): OpsResult<Anomaly> => {
      anomalies = Object.freeze([...anomalies, structuredClone(a) as Anomaly]);
      return ok(a);
    },
    listAnomalies: (serviceId): OpsResult<Anomaly> =>
      okList(serviceId ? anomalies.filter((a) => a.serviceId === serviceId) : anomalies),

    createIncident: (i): OpsResult<Incident> => {
      incidents = Object.freeze([...incidents, structuredClone(i) as Incident]);
      return ok(i);
    },
    updateIncidentStatus: (id, status, timestamp): OpsResult<Incident> => {
      const idx = incidents.findIndex((i) => i.incidentId === id);
      if (idx === -1) return okList([]);
      const updated = Object.freeze({ ...incidents[idx], status, ...(status === 'resolved' ? { resolvedAt: timestamp } : {}) });
      incidents = Object.freeze(incidents.map((i, n) => n === idx ? updated : i));
      return ok(updated);
    },
    listIncidents: (status): OpsResult<Incident> =>
      okList(status ? incidents.filter((i) => i.status === status) : incidents),

    proposeHypothesis: (h): OpsResult<RootCauseHypothesis> => {
      hypotheses = Object.freeze([...hypotheses, structuredClone(h) as RootCauseHypothesis]);
      return ok(h);
    },
    confirmHypothesis: (id): OpsResult<RootCauseHypothesis> => {
      const idx = hypotheses.findIndex((h) => h.hypothesisId === id);
      if (idx === -1) return okList([]);
      const h = hypotheses[idx];
      if (h.status === 'confirmed') return fail('ALREADY_CONFIRMED', 'Hypothesis is already confirmed.');
      if (h.status === 'rejected') return fail('ALREADY_REJECTED', 'Cannot confirm a rejected hypothesis.');
      if (h.confidence < 0.7) return fail('INSUFFICIENT_CONFIDENCE', 'Cannot confirm hypothesis with confidence below 0.7.');
      if (h.conflictingEvidence && h.conflictingEvidence.length > 0) return fail('CONFLICTING_EVIDENCE', 'Cannot confirm hypothesis with unresolved conflicting evidence.');
      const updated = Object.freeze({ ...h, status: 'confirmed' as const, confidence: h.confidence });
      hypotheses = Object.freeze(hypotheses.map((hi, n) => n === idx ? updated : hi));
      return ok(updated);
    },

    /* Post-Incident Review (4.6L) */
    createReview: (r): OpsResult<PostIncidentReview> => {
      reviews = Object.freeze([...reviews, structuredClone(r) as PostIncidentReview]);
      return ok(r);
    },
    getReview: (reviewId): OpsResult<PostIncidentReview> => {
      const found = reviews.find((r) => r.reviewId === reviewId);
      return found ? ok(found) : okList([]);
    },
    completeReview: (id, completedAt): OpsResult<PostIncidentReview> => {
      const idx = reviews.findIndex((r) => r.reviewId === id);
      if (idx === -1) return okList([]);
      const updated = Object.freeze({ ...reviews[idx], status: 'completed' as const, completedAt });
      reviews = Object.freeze(reviews.map((r, n) => n === idx ? updated : r));
      return ok(updated);
    },
    listReviews: (incidentId): OpsResult<PostIncidentReview> =>
      okList(incidentId ? reviews.filter((r) => r.incidentId === incidentId) : reviews),
    addActionItem: (reviewId, action): OpsResult<PostIncidentActionItem> => {
      const idx = reviews.findIndex((r) => r.reviewId === reviewId);
      if (idx === -1) return okList([]);
      const r = reviews[idx];
      const updated = Object.freeze({ ...r, actionItems: Object.freeze([...r.actionItems, structuredClone(action) as PostIncidentActionItem]) });
      reviews = Object.freeze(reviews.map((ri, n) => n === idx ? updated : ri));
      return ok(action);
    },

    proposeRemediation: (r): OpsResult<RemediationCandidate> => {
      remediations = Object.freeze([...remediations, structuredClone(r) as RemediationCandidate]);
      return ok(r);
    },
    listRemediations: (incidentId): OpsResult<RemediationCandidate> =>
      okList(incidentId ? remediations.filter((r) => r.incidentId === incidentId) : remediations),

    createFlag: (f): OpsResult<FeatureFlag> => {
      flags = Object.freeze([...flags, structuredClone(f) as FeatureFlag]);
      return ok(f);
    },
    evaluateFlag: (flagId): OpsResult<boolean> => {
      const flag = flags.find((f) => f.flagId === flagId);
      return ok(flag?.enabled ?? false);
    },

    createExperiment: (e): OpsResult<Experiment> => {
      experiments = Object.freeze([...experiments, structuredClone(e) as Experiment]);
      return ok(e);
    },
    updateExperimentResult: (id, result, confidence): OpsResult<Experiment> => {
      const idx = experiments.findIndex((e) => e.experimentId === id);
      if (idx === -1) return okList([]);
      const updated = Object.freeze({ ...experiments[idx], result, confidence, status: 'completed' as const });
      experiments = Object.freeze(experiments.map((e, n) => n === idx ? updated : e));
      return ok(updated);
    },

    proposeMaintenance: (m): OpsResult<MaintenanceCandidate> => {
      maintenances = Object.freeze([...maintenances, structuredClone(m) as MaintenanceCandidate]);
      return ok(m);
    },
    listMaintenance: (type): OpsResult<MaintenanceCandidate> =>
      okList(type ? maintenances.filter((m) => m.type === type) : maintenances),

    recordCost: (c): OpsResult<CostRecord> => {
      costs = Object.freeze([...costs, structuredClone(c) as CostRecord]);
      return ok(c);
    },
    listCosts: (serviceId): OpsResult<CostRecord> =>
      okList(serviceId ? costs.filter((c) => c.serviceId === serviceId) : costs),

    recordSecuritySignal: (s): OpsResult<SecuritySignal> => {
      securitySignals = Object.freeze([...securitySignals, structuredClone(s) as SecuritySignal]);
      return ok(s);
    },
    listSecuritySignals: (): OpsResult<SecuritySignal> => okList(securitySignals),

    recordPrivacySignal: (s): OpsResult<PrivacySignal> => {
      privacySignals = Object.freeze([...privacySignals, structuredClone(s) as PrivacySignal]);
      return ok(s);
    },

    proposeEvolution: (p): OpsResult<EvolutionProposal> => {
      evolutions = Object.freeze([...evolutions, structuredClone(p) as EvolutionProposal]);
      return ok(p);
    },

    createPortfolio: (p): OpsResult<Portfolio> => {
      portfolios = Object.freeze([...portfolios, structuredClone(p) as Portfolio]);
      return ok(p);
    },

    recordSimulation: (s): OpsResult<Simulation> => {
      simulations = Object.freeze([...simulations, structuredClone(s) as Simulation]);
      return ok(s);
    },
  });

  return service;
};
