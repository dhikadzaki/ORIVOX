export type MissionErrorCode =
  | 'MISSION_NOT_FOUND'
  | 'MISSION_INVALID'
  | 'MISSION_SCOPE_DENIED'
  | 'MISSION_OWNER_MISSING'
  | 'MISSION_VERSION_CONFLICT'
  | 'MISSION_STATUS_INVALID';

export class MissionError extends Error {
  readonly code: MissionErrorCode;
  readonly details: Record<string, unknown>;

  constructor(code: MissionErrorCode, message: string, details: Record<string, unknown> = {}) {
    super(message);
    this.name = 'MissionError';
    this.code = code;
    this.details = details;
  }
}

export const createMissionError = (code: MissionErrorCode, message: string, details?: Record<string, unknown>): MissionError =>
  new MissionError(code, message, details);
