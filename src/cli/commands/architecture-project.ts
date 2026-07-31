import { print, printError, section } from '../output.js';
import { createFileArchitectureProjectRepository } from '../../infrastructure/architecture/file-architecture-project-repository.js';
import { createArchitectureProjectService } from '../../application/architecture/architecture-project-service.js';
import type { CommandContext } from '../../application/commandContext.js';
import type { ArchitectureProjectStatus } from '../../core/architecture-intelligence/models.js';

const getService = (cwd: string) => {
  const repo = createFileArchitectureProjectRepository(cwd);
  return createArchitectureProjectService(repo);
};

export const executeArchitectureProject = async (
  args: string[],
  context: CommandContext
): Promise<number> => {
  const [subcommand, ...subargs] = args;
  const service = getService(context.cwd);

  switch (subcommand) {
    case 'create': {
      const name = subargs[0];
      const desc = subargs[1] ?? '';
      if (!name) {
        printError('Usage: orivox architecture project create <name> [description]');
        return 2;
      }
      const result = await service.createProject({ name, description: desc });
      if (!result.ok) {
        for (const err of result.errors) printError(`Error: ${err.message}`);
        return 1;
      }
      section('Architecture Project Created');
      print(`  ID: ${result.value!.projectId}`);
      print(`  Name: ${result.value!.name}`);
      print(`  Status: ${result.value!.status}`);
      return 0;
    }

    case 'list': {
      const status = subargs[0] as ArchitectureProjectStatus | undefined;
      const result = status ? await service.listProjects(status) : await service.listProjects();
      if (!result.ok) {
        for (const err of result.errors) printError(`Error: ${err.message}`);
        return 1;
      }
      if (result.values.length === 0) {
        print('No architecture projects found.');
        return 0;
      }
      section('Architecture Projects');
      for (const project of result.values) {
        print(`  ${project.projectId}: ${project.name} [${project.status}]`);
      }
      return 0;
    }

    case 'get': {
      const projectId = subargs[0];
      if (!projectId) {
        printError('Usage: orivox architecture project get <project-id>');
        return 2;
      }
      const result = await service.getProject(projectId);
      if (!result.ok) {
        for (const err of result.errors) printError(`Error: ${err.message}`);
        return 1;
      }
      section('Architecture Project');
      print(`  ID: ${result.value!.projectId}`);
      print(`  Name: ${result.value!.name}`);
      print(`  Description: ${result.value!.description}`);
      print(`  Status: ${result.value!.status}`);
      print(`  Version: ${result.value!.version}`);
      return 0;
    }

    case 'complete': {
      const projectId = subargs[0];
      if (!projectId) {
        printError('Usage: orivox architecture project complete <project-id>');
        return 2;
      }
      const result = await service.completeProject(projectId);
      if (!result.ok) {
        for (const err of result.errors) printError(`Error: ${err.message}`);
        return 1;
      }
      print(`Project ${projectId} completed.`);
      return 0;
    }

    default:
      printError('Usage: orivox architecture project <create|list|get|complete>');
      return 2;
  }
};
