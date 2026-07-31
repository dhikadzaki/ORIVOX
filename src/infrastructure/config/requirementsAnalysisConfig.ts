import path from 'node:path';

import { getWorkspaceDir } from './workspaceConfig.js';

export const REQUIREMENTS_ANALYSIS_FILE_NAME = 'requirements-analysis.json';

export const getRequirementsAnalysisFilePath = (cwd: string): string => {
  return path.join(getWorkspaceDir(cwd), REQUIREMENTS_ANALYSIS_FILE_NAME);
};
