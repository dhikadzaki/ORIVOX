import path from 'node:path';

import { getWorkspaceDir } from './workspaceConfig.js';

export const REQUIREMENTS_SESSION_FILE_NAME = 'requirements-session.json';

export const getRequirementsSessionFilePath = (cwd: string): string => {
  return path.join(getWorkspaceDir(cwd), REQUIREMENTS_SESSION_FILE_NAME);
};
