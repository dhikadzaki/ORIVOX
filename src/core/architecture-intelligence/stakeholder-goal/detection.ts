import type { Stakeholder, Goal, StakeholderRole, MissingStakeholderDetection, ConflictingGoalDetection } from './types.js';

export const detectMissingStakeholders = (
  stakeholders: readonly Stakeholder[],
  goals: readonly Goal[],
): readonly MissingStakeholderDetection[] => {
  const detections: MissingStakeholderDetection[] = [];
  const presentRoles = new Set<StakeholderRole>(stakeholders.map(s => s.role));

  const criticalRoles: StakeholderRole[] = [
    'sponsor', 'product_owner', 'architect', 'end_user', 'security_officer',
  ];

  for (const role of criticalRoles) {
    if (!presentRoles.has(role)) {
      detections.push({
        detectedRole: role,
        reason: `No stakeholder with role "${role}" has been identified. This role is typically critical for project success.`,
        confidence: 0.7,
      });
    }
  }

  const hasTechnicalGoal = goals.some(g => g.type === 'technical' || g.type === 'quality');
  if (hasTechnicalGoal && !presentRoles.has('developer') && !presentRoles.has('architect')) {
    detections.push({
      detectedRole: 'developer',
      reason: 'Technical goals exist but no developer or architect stakeholder is identified.',
      confidence: 0.6,
    });
  }

  const hasComplianceGoal = goals.some(g => g.type === 'compliance');
  if (hasComplianceGoal && !presentRoles.has('compliance_officer')) {
    detections.push({
      detectedRole: 'compliance_officer',
      reason: 'Compliance goals exist but no compliance officer stakeholder is identified.',
      confidence: 0.8,
    });
  }

  return Object.freeze(detections);
};

export const detectConflictingGoals = (
  goals: readonly Goal[],
): readonly ConflictingGoalDetection[] => {
  const detections: ConflictingGoalDetection[] = [];
  const goalPairs = new Set<string>();

  for (let i = 0; i < goals.length; i++) {
    for (let j = i + 1; j < goals.length; j++) {
      const a = goals[i];
      const b = goals[j];
      const pairKey = `${a.goalId}:${b.goalId}`;
      if (goalPairs.has(pairKey)) continue;
      goalPairs.add(pairKey);

      const explicitConflict = a.relations.some(
        r => r.relationType === 'conflicts_with' && r.targetGoalId === b.goalId
      );

      if (explicitConflict) {
        detections.push({
          goalIdA: a.goalId,
          goalIdB: b.goalId,
          conflictDescription: `Goal "${a.name}" explicitly conflicts with "${b.name}"`,
          severity: 'high',
        });
        continue;
      }

      if (a.priority === 'critical' && b.priority === 'critical' && a.type === 'security' && b.type === 'quality') {
        detections.push({
          goalIdA: a.goalId,
          goalIdB: b.goalId,
          conflictDescription: `Security goal "${a.name}" and performance goal "${b.name}" both have critical priority and may conflict`,
          severity: 'medium',
        });
      }
    }
  }

  return Object.freeze(detections);
};

export const detectUnverifiableOutcomes = (
  goals: readonly Goal[],
): readonly Goal[] => {
  return Object.freeze(goals.filter(g =>
    g.successCriteria.length === 0 ||
    g.successCriteria.some(sc => !sc.verificationMethod || !sc.description || sc.description.trim().length === 0)
  ));
};
