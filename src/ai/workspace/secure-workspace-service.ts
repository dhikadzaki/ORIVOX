import { createHash } from 'node:crypto';
import path from 'node:path';

import {
  SECURE_AGENT_WORKSPACE_SCHEMA_VERSION,
  createSecureWorkspaceError,
  createSecureWorkspaceMetadata,
  deterministicSecureWorkspaceAuditEventId,
  deterministicSecureWorkspaceRollbackId,
  type SecureAgentWorkspacePolicy,
  type SecureWorkspaceArtifactRecord,
  type SecureWorkspaceArtifactRequest,
  type SecureWorkspaceAuditEvent,
  type SecureWorkspaceAuditEventType,
  type SecureWorkspaceChangeRef,
  type SecureWorkspaceCommandContract,
  type SecureWorkspaceCommandEvaluation,
  type SecureWorkspaceCommandRequest,
  type SecureWorkspaceDecision,
  type SecureWorkspaceError,
  type SecureWorkspaceMetadata,
  type SecureWorkspaceNetworkEvaluation,
  type SecureWorkspaceNetworkRequest,
  type SecureWorkspaceNetworkTarget,
  type SecureWorkspacePathEvaluation,
  type SecureWorkspacePathRequest,
  type SecureWorkspaceResult,
  type SecureWorkspaceRollbackEntry,
  type SecureWorkspaceRollbackPlan,
  type SecureWorkspaceSnapshotRecord,
  type SecureWorkspaceSnapshotRequest,
  type SecureWorkspaceWarning,
} from './secure-workspace-models.js';
import { DEFAULT_SECURE_AGENT_WORKSPACE_POLICY } from './secure-workspace-policy.js';
import {
  isStrictSecureWorkspaceTimestamp,
  validateSecureAgentWorkspacePolicy,
  validateSecureWorkspaceArtifactRecord,
  validateSecureWorkspaceArtifactRequest,
  validateSecureWorkspaceCommandRequest,
  validateSecureWorkspaceNetworkRequest,
  validateSecureWorkspacePathRequest,
  validateSecureWorkspaceRollbackPlan,
  validateSecureWorkspaceSnapshotRecord,
  validateSecureWorkspaceSnapshotRequest,
} from './secure-workspace-validation.js';

export type SecureWorkspaceService = Readonly<{
  evaluatePath(request: SecureWorkspacePathRequest): SecureWorkspacePathEvaluation;
  evaluateCommand(request: SecureWorkspaceCommandRequest): SecureWorkspaceCommandEvaluation;
  evaluateNetwork(request: SecureWorkspaceNetworkRequest): SecureWorkspaceNetworkEvaluation;
  quarantineArtifact(request: SecureWorkspaceArtifactRequest): SecureWorkspaceResult<SecureWorkspaceArtifactRecord>;
  releaseArtifact(artifactId: string, timestamp: string, reviewerId: string, currentFingerprint: string): SecureWorkspaceResult<SecureWorkspaceArtifactRecord>;
  discardArtifact(artifactId: string, timestamp: string, reason: string): SecureWorkspaceResult<SecureWorkspaceArtifactRecord>;
  captureSnapshot(request: SecureWorkspaceSnapshotRequest): SecureWorkspaceResult<SecureWorkspaceSnapshotRecord>;
  planRollback(snapshotId: string, timestamp: string): SecureWorkspaceResult<SecureWorkspaceRollbackPlan>;
  getArtifact(artifactId: string): SecureWorkspaceArtifactRecord | undefined;
  getSnapshot(snapshotId: string): SecureWorkspaceSnapshotRecord | undefined;
  getRollbackPlan(rollbackId: string): SecureWorkspaceRollbackPlan | undefined;
  listAuditEvents(requestId?: string): readonly SecureWorkspaceAuditEvent[];
  clear(timestamp: string): SecureWorkspaceResult;
}>;

type PathResolution = Readonly<{
  ok: boolean;
  reason: string;
  canonicalPath?: string;
  relativePath?: string;
  errors: readonly SecureWorkspaceError[];
}>;

const safeTimestamp = (timestamp: string): string =>
  isStrictSecureWorkspaceTimestamp(timestamp) ? timestamp : '1970-01-01T00:00:00.000Z';

const stableValue = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value as Readonly<Record<string, unknown>>)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, nested]) => [key, stableValue(nested)]));
  }
  return value;
};

const stableJson = (value: unknown): string => JSON.stringify(stableValue(value));

const byteLength = (value: string): number => Buffer.byteLength(value, 'utf-8');

const cloneArtifact = (record: SecureWorkspaceArtifactRecord): SecureWorkspaceArtifactRecord => structuredClone(record) as SecureWorkspaceArtifactRecord;
const cloneSnapshot = (record: SecureWorkspaceSnapshotRecord): SecureWorkspaceSnapshotRecord => structuredClone(record) as SecureWorkspaceSnapshotRecord;
const cloneRollback = (plan: SecureWorkspaceRollbackPlan): SecureWorkspaceRollbackPlan => structuredClone(plan) as SecureWorkspaceRollbackPlan;

const result = <TValue>(details: Partial<SecureWorkspaceResult<TValue>> = Object.freeze({})): SecureWorkspaceResult<TValue> => Object.freeze({
  ok: details.ok ?? (details.errors === undefined || details.errors.length === 0),
  ...(details.value === undefined ? {} : { value: details.value }),
  values: Object.freeze([...(details.values ?? [])]),
  warnings: Object.freeze([...(details.warnings ?? [])]),
  errors: Object.freeze([...(details.errors ?? [])]),
  auditEvents: Object.freeze([...(details.auditEvents ?? [])]),
  metadata: createSecureWorkspaceMetadata(details.metadata),
});

const isInsideRoot = (root: string, candidate: string): boolean => {
  const relative = path.relative(root, candidate);
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
};

const normalizeRelativePath = (relativePath: string): string => {
  if (relativePath === '') return '.';
  return relativePath.split(path.sep).join('/');
};

const requestedPathHasTraversal = (requestedPath: string): boolean =>
  requestedPath.replace(/\\/gu, '/').split('/').includes('..');

const normalizePolicyPrefix = (prefix: string): string => {
  const normalized = path.posix.normalize(prefix.replace(/\\/gu, '/'));
  return normalized === '' ? '.' : normalized;
};

const relativePathMatchesPrefix = (relativePath: string, prefix: string): boolean => {
  const normalizedPrefix = normalizePolicyPrefix(prefix);
  if (normalizedPrefix === '.') return true;
  return relativePath === normalizedPrefix || relativePath.startsWith(`${normalizedPrefix}/`);
};

const targetContainsPrivateNetwork = (host: string): boolean => {
  const normalized = host.toLowerCase();
  if (normalized === 'localhost' || normalized === '::1') return true;
  if (normalized.startsWith('127.') || normalized.startsWith('10.') || normalized.startsWith('192.168.')) return true;
  const match = /^172\.(\d{1,2})\./u.exec(normalized);
  if (match?.[1] !== undefined) {
    const second = Number.parseInt(match[1], 10);
    if (second >= 16 && second <= 31) return true;
  }
  return normalized.startsWith('169.254.') || normalized.startsWith('fc') || normalized.startsWith('fd');
};

export const fingerprintSecureWorkspaceArtifact = (request: SecureWorkspaceArtifactRequest): string => {
  if (request.contentFingerprint !== undefined) return request.contentFingerprint;
  return `sha256:${createHash('sha256').update(stableJson({
    artifactId: request.artifactId,
    byteLength: request.byteLength,
    fileName: request.fileName,
    mimeType: request.mimeType,
    sourceRequestId: request.sourceRequestId,
  })).digest('hex')}`;
};

export const createSecureWorkspaceService = (
  policy: SecureAgentWorkspacePolicy = DEFAULT_SECURE_AGENT_WORKSPACE_POLICY,
): SecureWorkspaceService => {
  let artifacts = Object.freeze([] as SecureWorkspaceArtifactRecord[]);
  let snapshots = Object.freeze([] as SecureWorkspaceSnapshotRecord[]);
  let rollbackPlans = Object.freeze([] as SecureWorkspaceRollbackPlan[]);
  let auditEvents = Object.freeze([] as SecureWorkspaceAuditEvent[]);

  const appendEvent = (event: SecureWorkspaceAuditEvent): void => {
    auditEvents = Object.freeze([...auditEvents, event].sort((left, right) => left.requestId.localeCompare(right.requestId) || left.sequence - right.sequence));
  };

  const eventFor = (
    requestId: string,
    eventType: SecureWorkspaceAuditEventType,
    decision: SecureWorkspaceDecision,
    timestamp: string,
    safeSummary: string,
    metadata: SecureWorkspaceMetadata = Object.freeze({}),
  ): SecureWorkspaceAuditEvent => {
    const sequence = auditEvents.filter((event) => event.requestId === requestId).length + 1;
    return Object.freeze({
      eventId: deterministicSecureWorkspaceAuditEventId(requestId, sequence),
      requestId,
      sequence,
      eventType,
      decision,
      timestamp: safeTimestamp(timestamp),
      safeSummary,
      metadata: createSecureWorkspaceMetadata(metadata),
    });
  };

  const resolvePath = (requestedPath: string): PathResolution => {
    const root = path.resolve(policy.paths.workspaceRoot);
    if (byteLength(requestedPath) > policy.limits.maxPathBytes) {
      return Object.freeze({
        ok: false,
        reason: 'Path is longer than workspace policy allows.',
        errors: Object.freeze([createSecureWorkspaceError('SECURE_WORKSPACE_PATH_TOO_LONG', 'Path exceeds maxPathBytes.')]),
      });
    }
    if (requestedPathHasTraversal(requestedPath)) {
      return Object.freeze({
        ok: false,
        reason: 'Path traversal segments are not allowed.',
        errors: Object.freeze([createSecureWorkspaceError('SECURE_WORKSPACE_PATH_TRAVERSAL', 'Path traversal is blocked.')]),
      });
    }

    const candidate = path.isAbsolute(requestedPath)
      ? path.resolve(requestedPath)
      : path.resolve(root, requestedPath);
    if (!isInsideRoot(root, candidate)) {
      return Object.freeze({
        ok: false,
        reason: 'Path escapes the workspace root.',
        errors: Object.freeze([createSecureWorkspaceError('SECURE_WORKSPACE_PATH_OUTSIDE_ROOT', 'Path is outside the workspace root.')]),
      });
    }

    const relativePath = normalizeRelativePath(path.relative(root, candidate));
    const segments = relativePath === '.' ? [] : relativePath.split('/');
    const deniedSegment = segments.find((segment) => policy.paths.deniedPathSegments.includes(segment));
    if (deniedSegment !== undefined) {
      return Object.freeze({
        ok: false,
        reason: `Path contains denied workspace segment '${deniedSegment}'.`,
        errors: Object.freeze([createSecureWorkspaceError('SECURE_WORKSPACE_PATH_DENIED_SEGMENT', 'Path contains a denied segment.', createSecureWorkspaceMetadata({ segment: deniedSegment }))]),
      });
    }

    if (!policy.paths.allowedPathPrefixes.some((prefix) => relativePathMatchesPrefix(relativePath, prefix))) {
      return Object.freeze({
        ok: false,
        reason: 'Path is outside allowed workspace prefixes.',
        errors: Object.freeze([createSecureWorkspaceError('SECURE_WORKSPACE_PATH_PREFIX_DENIED', 'Path is outside allowed prefixes.')]),
      });
    }

    for (const symlink of policy.paths.knownSymlinks) {
      const linkPath = path.resolve(root, symlink.linkPath);
      if (candidate !== linkPath && !candidate.startsWith(`${linkPath}${path.sep}`)) continue;
      if (!policy.paths.followSymlinks) {
        return Object.freeze({
          ok: false,
          reason: 'Known symlink traversal is disabled by workspace policy.',
          errors: Object.freeze([createSecureWorkspaceError('SECURE_WORKSPACE_SYMLINK_BLOCKED', 'Known symlink traversal is blocked.')]),
        });
      }
      const suffix = path.relative(linkPath, candidate);
      const targetRoot = path.isAbsolute(symlink.targetPath)
        ? path.resolve(symlink.targetPath)
        : path.resolve(root, symlink.targetPath);
      const resolvedTarget = path.resolve(targetRoot, suffix);
      if (!isInsideRoot(root, resolvedTarget)) {
        return Object.freeze({
          ok: false,
          reason: 'Known symlink target escapes the workspace root.',
          errors: Object.freeze([createSecureWorkspaceError('SECURE_WORKSPACE_SYMLINK_ESCAPE', 'Symlink escape is blocked.')]),
        });
      }
    }

    return Object.freeze({
      ok: true,
      reason: 'Path is within secure workspace scope.',
      canonicalPath: candidate,
      relativePath,
      errors: Object.freeze([]),
    });
  };

  const pathEvaluationFor = (
    request: SecureWorkspacePathRequest,
    resolution: PathResolution,
    extraErrors: readonly SecureWorkspaceError[] = Object.freeze([]),
  ): SecureWorkspacePathEvaluation => {
    const errors = Object.freeze([...extraErrors, ...resolution.errors]);
    const allowed = errors.length === 0 && resolution.ok;
    const event = eventFor(
      request.requestId,
      allowed ? 'secure.workspace.path.allowed' : 'secure.workspace.path.denied',
      allowed ? 'allow' : 'deny',
      request.timestamp,
      allowed ? 'Workspace path allowed by secure scope policy.' : resolution.reason,
      createSecureWorkspaceMetadata({ operation: request.operation }),
    );
    appendEvent(event);
    return Object.freeze({
      requestId: request.requestId,
      operation: request.operation,
      decision: allowed ? 'allow' : 'deny',
      allowed,
      requiresApproval: request.operation !== 'filesystem.read',
      reason: allowed ? 'Path is within secure workspace scope.' : resolution.reason,
      workspaceRoot: path.resolve(policy.paths.workspaceRoot),
      ...(resolution.canonicalPath === undefined ? {} : { canonicalPath: resolution.canonicalPath }),
      ...(resolution.relativePath === undefined ? {} : { relativePath: resolution.relativePath }),
      warnings: Object.freeze([]),
      errors,
      auditEvent: event,
      metadata: createSecureWorkspaceMetadata(request.metadata),
    });
  };

  const failWithEvent = <TValue>(requestId: string, eventType: SecureWorkspaceAuditEventType, timestamp: string, reason: string, errors: readonly SecureWorkspaceError[]): SecureWorkspaceResult<TValue> => {
    const event = eventFor(requestId, eventType, 'deny', timestamp, reason);
    appendEvent(event);
    return result({ ok: false, errors, auditEvents: Object.freeze([event]) });
  };

  const readArtifact = (artifactId: string): SecureWorkspaceArtifactRecord | undefined => artifacts.find((record) => record.artifactId === artifactId);
  const replaceArtifact = (artifact: SecureWorkspaceArtifactRecord): void => {
    artifacts = Object.freeze([...artifacts.filter((record) => record.artifactId !== artifact.artifactId), cloneArtifact(artifact)].sort((left, right) => left.artifactId.localeCompare(right.artifactId)));
  };
  const readSnapshot = (snapshotId: string): SecureWorkspaceSnapshotRecord | undefined => snapshots.find((record) => record.snapshotId === snapshotId);
  const replaceSnapshot = (snapshot: SecureWorkspaceSnapshotRecord): void => {
    snapshots = Object.freeze([...snapshots.filter((record) => record.snapshotId !== snapshot.snapshotId), cloneSnapshot(snapshot)].sort((left, right) => left.snapshotId.localeCompare(right.snapshotId)));
  };
  const readRollbackPlan = (rollbackId: string): SecureWorkspaceRollbackPlan | undefined => rollbackPlans.find((plan) => plan.rollbackId === rollbackId);

  const service: SecureWorkspaceService = Object.freeze({
    evaluatePath: (request): SecureWorkspacePathEvaluation => {
      const policyValidation = validateSecureAgentWorkspacePolicy(policy);
      const requestValidation = validateSecureWorkspacePathRequest(request);
      if (!policyValidation.valid || !requestValidation.valid) {
        return pathEvaluationFor(
          request,
          Object.freeze({ ok: false, reason: 'Workspace path request is invalid.', errors: Object.freeze([]) }),
          Object.freeze([...policyValidation.errors, ...requestValidation.errors]),
        );
      }
      return pathEvaluationFor(request, resolvePath(request.requestedPath));
    },
    evaluateCommand: (request): SecureWorkspaceCommandEvaluation => {
      const policyValidation = validateSecureAgentWorkspacePolicy(policy);
      const requestValidation = validateSecureWorkspaceCommandRequest(request);
      const errors: SecureWorkspaceError[] = [...policyValidation.errors, ...requestValidation.errors];
      const timestamp = safeTimestamp(request.timestamp);
      let reason = 'Command is allowed by secure workspace policy.';
      let contract: SecureWorkspaceCommandContract | undefined;

      if (request.rawCommand !== undefined && request.rawCommand.trim().length > 0) {
        errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_RAW_SHELL_DISABLED', 'Raw shell command strings are not allowed.'));
        reason = 'Raw shell execution is disabled.';
      }
      if (!policy.commands.allowedExecutables.includes(request.executable)) {
        errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_COMMAND_NOT_ALLOWED', 'Executable is not allowlisted.'));
        reason = 'Executable is not allowlisted.';
      }
      if (request.args.length > policy.limits.maxCommandArgs) {
        errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_COMMAND_TOO_MANY_ARGS', 'Command exceeds maxCommandArgs.'));
        reason = 'Command exceeds argument count limits.';
      }
      if (byteLength(request.args.join('\0')) > policy.limits.maxCommandArgBytes) {
        errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_COMMAND_ARGS_TOO_LARGE', 'Command arguments exceed maxCommandArgBytes.'));
        reason = 'Command exceeds argument byte limits.';
      }
      const blockedArg = request.args.find((arg) => policy.commands.blockedArgTokens.some((token) => token.length > 0 && arg.includes(token)));
      if (blockedArg !== undefined) {
        errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_COMMAND_ARG_BLOCKED', 'Command argument contains a blocked shell token.'));
        reason = 'Command arguments contain blocked shell tokens.';
      }
      const requestedTimeout = request.timeoutMs ?? policy.commands.timeoutMs;
      if (requestedTimeout > policy.commands.timeoutMs || requestedTimeout > policy.limits.timeoutMs) {
        errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_COMMAND_TIMEOUT_EXCEEDED', 'Command timeout exceeds workspace policy.'));
        reason = 'Command exceeds timeout policy.';
      }

      const cwdResolution = resolvePath(request.cwd ?? '.');
      if (!cwdResolution.ok || cwdResolution.canonicalPath === undefined) {
        errors.push(...cwdResolution.errors, createSecureWorkspaceError('SECURE_WORKSPACE_COMMAND_CWD_DENIED', 'Command cwd is outside secure workspace scope.'));
        reason = 'Command cwd is outside secure workspace scope.';
      }
      if (errors.length === 0) {
        contract = Object.freeze({
          argv: Object.freeze([request.executable, ...request.args]),
          cwd: cwdResolution.canonicalPath as string,
          timeoutMs: requestedTimeout,
          shell: false,
          outputTrust: 'untrusted',
        });
      }
      const allowed = errors.length === 0;
      const event = eventFor(request.requestId, allowed ? 'secure.workspace.command.allowed' : 'secure.workspace.command.denied', allowed ? 'allow' : 'deny', timestamp, reason, createSecureWorkspaceMetadata({ executable: request.executable }));
      appendEvent(event);
      return Object.freeze({
        requestId: request.requestId,
        decision: allowed ? 'allow' : 'deny',
        allowed,
        requiresApproval: true,
        reason,
        ...(contract === undefined ? {} : { contract }),
        warnings: Object.freeze([] as SecureWorkspaceWarning[]),
        errors: Object.freeze(errors),
        auditEvent: event,
        metadata: createSecureWorkspaceMetadata(request.metadata),
      });
    },
    evaluateNetwork: (request): SecureWorkspaceNetworkEvaluation => {
      const policyValidation = validateSecureAgentWorkspacePolicy(policy);
      const requestValidation = validateSecureWorkspaceNetworkRequest(request);
      const errors: SecureWorkspaceError[] = [...policyValidation.errors, ...requestValidation.errors];
      const host = request.host.toLowerCase();
      const normalizedTarget: SecureWorkspaceNetworkTarget = Object.freeze({
        protocol: request.protocol,
        host,
        ...(request.port === undefined ? {} : { port: request.port }),
        ...(request.path === undefined ? {} : { pathPrefix: request.path }),
      });
      let reason = 'Network target is allowed by scoped allowlist.';
      if (!policy.network.allowPrivateNetwork && targetContainsPrivateNetwork(host)) {
        errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_PRIVATE_NETWORK_DENIED', 'Private network targets are blocked.'));
        reason = 'Private network targets are blocked.';
      }
      const allowedByTarget = policy.network.allowedTargets.some((target) =>
        target.protocol === request.protocol &&
        target.host.toLowerCase() === host &&
        (target.port === undefined || target.port === request.port) &&
        (target.pathPrefix === undefined || (request.path ?? '/').startsWith(target.pathPrefix)),
      );
      if (!allowedByTarget) {
        errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_NETWORK_DENIED_BY_DEFAULT', 'Network access is denied unless explicitly allowlisted.'));
        reason = 'Network access is denied unless explicitly allowlisted.';
      }
      const allowed = errors.length === 0;
      const event = eventFor(request.requestId, allowed ? 'secure.workspace.network.allowed' : 'secure.workspace.network.denied', allowed ? 'allow' : 'deny', request.timestamp, reason, createSecureWorkspaceMetadata({ host, protocol: request.protocol }));
      appendEvent(event);
      return Object.freeze({
        requestId: request.requestId,
        decision: allowed ? 'allow' : 'deny',
        allowed,
        requiresApproval: true,
        reason,
        ...(allowed ? { normalizedTarget } : {}),
        warnings: Object.freeze([] as SecureWorkspaceWarning[]),
        errors: Object.freeze(errors),
        auditEvent: event,
        metadata: createSecureWorkspaceMetadata(request.metadata),
      });
    },
    quarantineArtifact: (request): SecureWorkspaceResult<SecureWorkspaceArtifactRecord> => {
      const validation = validateSecureWorkspaceArtifactRequest(request);
      const errors: SecureWorkspaceError[] = [...validation.errors];
      if (request.byteLength > policy.limits.maxArtifactBytes) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_ARTIFACT_TOO_LARGE', 'Artifact exceeds maxArtifactBytes.'));
      if (readArtifact(request.artifactId) !== undefined) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_ARTIFACT_DUPLICATE', 'Artifact already exists.'));
      if (errors.length > 0) return failWithEvent(request.artifactId, 'secure.workspace.artifact.quarantined', request.timestamp, 'Artifact quarantine request is invalid.', errors);
      const artifact: SecureWorkspaceArtifactRecord = Object.freeze({
        schemaVersion: SECURE_AGENT_WORKSPACE_SCHEMA_VERSION,
        artifactId: request.artifactId,
        sourceRequestId: request.sourceRequestId,
        fileName: request.fileName,
        mimeType: request.mimeType,
        byteLength: request.byteLength,
        fingerprint: fingerprintSecureWorkspaceArtifact(request),
        status: 'quarantined',
        quarantinedAt: request.timestamp,
        quarantineReason: 'Artifact requires explicit scan and release before reuse.',
        metadata: createSecureWorkspaceMetadata(request.metadata),
      });
      const recordValidation = validateSecureWorkspaceArtifactRecord(artifact);
      if (!recordValidation.valid) return result({ ok: false, errors: recordValidation.errors });
      replaceArtifact(artifact);
      const event = eventFor(artifact.artifactId, 'secure.workspace.artifact.quarantined', 'deny', request.timestamp, 'Artifact quarantined pending explicit release.', createSecureWorkspaceMetadata({ fingerprint: artifact.fingerprint }));
      appendEvent(event);
      return result({ value: cloneArtifact(artifact), values: Object.freeze([cloneArtifact(artifact)]), auditEvents: Object.freeze([event]) });
    },
    releaseArtifact: (artifactId, timestamp, reviewerId, currentFingerprint): SecureWorkspaceResult<SecureWorkspaceArtifactRecord> => {
      const artifact = readArtifact(artifactId);
      const errors: SecureWorkspaceError[] = [];
      if (artifact === undefined) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_ARTIFACT_NOT_FOUND', 'Artifact was not found.'));
      if (reviewerId.trim().length === 0) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_ARTIFACT_REVIEWER_REQUIRED', 'reviewerId is required.'));
      if (!isStrictSecureWorkspaceTimestamp(timestamp)) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_TIMESTAMP_INVALID', 'timestamp must be canonical ISO.'));
      if (artifact !== undefined && artifact.status !== 'quarantined') errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_ARTIFACT_INVALID_STATE', 'Only quarantined artifacts can be released.'));
      if (artifact !== undefined && artifact.fingerprint !== currentFingerprint) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_ARTIFACT_FINGERPRINT_CHANGED', 'Artifact fingerprint changed while quarantined.'));
      if (artifact === undefined || errors.length > 0) return failWithEvent(artifactId, 'secure.workspace.artifact.released', timestamp, 'Artifact release blocked.', errors);
      const released = Object.freeze({ ...artifact, status: 'released' as const, releasedAt: timestamp, releasedBy: reviewerId });
      const validation = validateSecureWorkspaceArtifactRecord(released);
      if (!validation.valid) return result({ ok: false, errors: validation.errors });
      replaceArtifact(released);
      const event = eventFor(artifactId, 'secure.workspace.artifact.released', 'allow', timestamp, 'Artifact released after explicit review.', createSecureWorkspaceMetadata({ reviewerId }));
      appendEvent(event);
      return result({ value: cloneArtifact(released), values: Object.freeze([cloneArtifact(released)]), auditEvents: Object.freeze([event]) });
    },
    discardArtifact: (artifactId, timestamp, reason): SecureWorkspaceResult<SecureWorkspaceArtifactRecord> => {
      const artifact = readArtifact(artifactId);
      const errors: SecureWorkspaceError[] = [];
      if (artifact === undefined) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_ARTIFACT_NOT_FOUND', 'Artifact was not found.'));
      if (reason.trim().length === 0) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_ARTIFACT_DISCARD_REASON_REQUIRED', 'discard reason is required.'));
      if (!isStrictSecureWorkspaceTimestamp(timestamp)) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_TIMESTAMP_INVALID', 'timestamp must be canonical ISO.'));
      if (artifact === undefined || errors.length > 0) return failWithEvent(artifactId, 'secure.workspace.artifact.discarded', timestamp, 'Artifact discard blocked.', errors);
      const discarded = Object.freeze({ ...artifact, status: 'discarded' as const, discardedAt: timestamp, discardReason: reason });
      const validation = validateSecureWorkspaceArtifactRecord(discarded);
      if (!validation.valid) return result({ ok: false, errors: validation.errors });
      replaceArtifact(discarded);
      const event = eventFor(artifactId, 'secure.workspace.artifact.discarded', 'deny', timestamp, 'Artifact discarded from quarantine.', createSecureWorkspaceMetadata());
      appendEvent(event);
      return result({ value: cloneArtifact(discarded), values: Object.freeze([cloneArtifact(discarded)]), auditEvents: Object.freeze([event]) });
    },
    captureSnapshot: (request): SecureWorkspaceResult<SecureWorkspaceSnapshotRecord> => {
      const validation = validateSecureWorkspaceSnapshotRequest(request);
      const errors: SecureWorkspaceError[] = [...validation.errors];
      if (request.changes.length > policy.limits.maxSnapshotEntries) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_SNAPSHOT_TOO_LARGE', 'Snapshot exceeds maxSnapshotEntries.'));
      if (readSnapshot(request.snapshotId) !== undefined) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_SNAPSHOT_DUPLICATE', 'Snapshot already exists.'));
      const resolvedChanges: SecureWorkspaceChangeRef[] = [];
      if (errors.length === 0) {
        for (const change of request.changes) {
          const resolution = resolvePath(change.path);
          if (!resolution.ok) errors.push(...resolution.errors);
          else resolvedChanges.push(Object.freeze({ ...change, metadata: createSecureWorkspaceMetadata(change.metadata) }));
        }
      }
      if (errors.length > 0) return failWithEvent(request.snapshotId, 'secure.workspace.snapshot.captured', request.timestamp, 'Snapshot capture blocked.', errors);
      const snapshot: SecureWorkspaceSnapshotRecord = Object.freeze({
        schemaVersion: SECURE_AGENT_WORKSPACE_SCHEMA_VERSION,
        snapshotId: request.snapshotId,
        capturedAt: request.timestamp,
        changes: Object.freeze(resolvedChanges.map((change) => Object.freeze({ ...change, metadata: createSecureWorkspaceMetadata(change.metadata) }))),
        metadata: createSecureWorkspaceMetadata(request.metadata),
      });
      const recordValidation = validateSecureWorkspaceSnapshotRecord(snapshot);
      if (!recordValidation.valid) return result({ ok: false, errors: recordValidation.errors });
      replaceSnapshot(snapshot);
      const event = eventFor(request.snapshotId, 'secure.workspace.snapshot.captured', 'allow', request.timestamp, 'Workspace snapshot metadata captured.', createSecureWorkspaceMetadata({ changes: snapshot.changes.length }));
      appendEvent(event);
      return result({ value: cloneSnapshot(snapshot), values: Object.freeze([cloneSnapshot(snapshot)]), auditEvents: Object.freeze([event]) });
    },
    planRollback: (snapshotId, timestamp): SecureWorkspaceResult<SecureWorkspaceRollbackPlan> => {
      const snapshot = readSnapshot(snapshotId);
      const errors: SecureWorkspaceError[] = [];
      if (snapshot === undefined) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_SNAPSHOT_NOT_FOUND', 'Snapshot was not found.'));
      if (!isStrictSecureWorkspaceTimestamp(timestamp)) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_TIMESTAMP_INVALID', 'timestamp must be canonical ISO.'));
      if (snapshot !== undefined && snapshot.changes.length > policy.limits.maxRollbackEntries) errors.push(createSecureWorkspaceError('SECURE_WORKSPACE_ROLLBACK_TOO_LARGE', 'Rollback exceeds maxRollbackEntries.'));
      if (snapshot === undefined || errors.length > 0) return failWithEvent(snapshotId, 'secure.workspace.rollback.planned', timestamp, 'Rollback planning blocked.', errors);
      const entries: readonly SecureWorkspaceRollbackEntry[] = Object.freeze([...snapshot.changes].reverse().map((change) => {
        const rollbackOperation = change.operation === 'filesystem.delete'
          ? 'restore_deleted'
          : change.beforeFingerprint === undefined
            ? 'delete_created'
            : 'restore_previous';
        return Object.freeze({
          path: change.path,
          rollbackOperation,
          ...(change.beforeFingerprint === undefined ? {} : { expectedFingerprint: change.beforeFingerprint }),
          safeSummary: `Rollback ${change.safeSummary}`,
          metadata: createSecureWorkspaceMetadata(change.metadata),
        });
      }));
      const rollback: SecureWorkspaceRollbackPlan = Object.freeze({
        schemaVersion: SECURE_AGENT_WORKSPACE_SCHEMA_VERSION,
        rollbackId: deterministicSecureWorkspaceRollbackId(snapshot.snapshotId),
        snapshotId: snapshot.snapshotId,
        plannedAt: timestamp,
        entries,
        metadata: createSecureWorkspaceMetadata({ snapshotCapturedAt: snapshot.capturedAt }),
      });
      const validation = validateSecureWorkspaceRollbackPlan(rollback);
      if (!validation.valid) return result({ ok: false, errors: validation.errors });
      rollbackPlans = Object.freeze([...rollbackPlans.filter((plan) => plan.rollbackId !== rollback.rollbackId), cloneRollback(rollback)].sort((left, right) => left.rollbackId.localeCompare(right.rollbackId)));
      const event = eventFor(snapshot.snapshotId, 'secure.workspace.rollback.planned', 'allow', timestamp, 'Workspace rollback plan created.', createSecureWorkspaceMetadata({ rollbackId: rollback.rollbackId }));
      appendEvent(event);
      return result({ value: cloneRollback(rollback), values: Object.freeze([cloneRollback(rollback)]), auditEvents: Object.freeze([event]) });
    },
    getArtifact: (artifactId): SecureWorkspaceArtifactRecord | undefined => {
      const artifact = readArtifact(artifactId);
      return artifact === undefined ? undefined : cloneArtifact(artifact);
    },
    getSnapshot: (snapshotId): SecureWorkspaceSnapshotRecord | undefined => {
      const snapshot = readSnapshot(snapshotId);
      return snapshot === undefined ? undefined : cloneSnapshot(snapshot);
    },
    getRollbackPlan: (rollbackId): SecureWorkspaceRollbackPlan | undefined => {
      const rollback = readRollbackPlan(rollbackId);
      return rollback === undefined ? undefined : cloneRollback(rollback);
    },
    listAuditEvents: (requestId): readonly SecureWorkspaceAuditEvent[] => {
      const filtered = requestId === undefined ? auditEvents : auditEvents.filter((event) => event.requestId === requestId);
      return Object.freeze(filtered.map((event) => structuredClone(event) as SecureWorkspaceAuditEvent));
    },
    clear: (timestamp): SecureWorkspaceResult => {
      artifacts = Object.freeze([] as SecureWorkspaceArtifactRecord[]);
      snapshots = Object.freeze([] as SecureWorkspaceSnapshotRecord[]);
      rollbackPlans = Object.freeze([] as SecureWorkspaceRollbackPlan[]);
      const event = eventFor('secure.workspace.clear', 'secure.workspace.cleared', 'allow', timestamp, 'Secure workspace control-plane state cleared.');
      appendEvent(event);
      return result({ auditEvents: Object.freeze([event]) });
    },
  });

  return service;
};
