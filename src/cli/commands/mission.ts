import { createFileMissionRepository } from '../../infrastructure/mission/file-mission-repository.js';
import { createMissionService } from '../../application/mission/mission-service.js';
import { createMissionIntelligenceService } from '../../core/mission-intelligence/service.js';
import { print, printError, section } from '../output.js';

const getMissionSvc = (cwd: string) => createMissionService(createFileMissionRepository(cwd));
const getMI = () => createMissionIntelligenceService();

export const executeMission = async (args: string[], cwd: string): Promise<number> => {
  const [subcommand, ...subargs] = args;

  switch (subcommand) {
    case 'create': {
      const name = subargs[0];
      if (!name) { printError('Usage: orivox mission create <name>'); return 2; }
      const result = await getMissionSvc(cwd).createMission({
        name, description: subargs[1] ?? '',
        owner: { entityType: 'user', entityId: 'user.1', displayName: 'Owner' },
        scope: { organizationId: 'org.1' },
      });
      if (!result.ok) { for (const e of result.errors) printError(`Error: ${e.message}`); return 1; }
      section('Mission Created');
      print(`  ID: ${result.value!.missionId}`);
      print(`  Name: ${result.value!.name}`);
      print(`  Status: ${result.value!.status}`);
      return 0;
    }
    case 'inspect': {
      const id = subargs[0];
      if (!id) { printError('Usage: orivox mission inspect <id>'); return 2; }
      const result = await getMissionSvc(cwd).getMission(id);
      if (!result.ok) { printError(`Mission '${id}' not found.`); return 1; }
      section('Mission');
      print(`  ID: ${result.value!.missionId}`);
      print(`  Name: ${result.value!.name}`);
      print(`  Status: ${result.value!.status}`);
      print(`  Owner: ${result.value!.owner.displayName}`);
      return 0;
    }
    case 'status': {
      const mi = getMI();
      const org = subargs[0] ?? 'org.1';
      const missions = await getMissionSvc(cwd).listByOrganization(org);
      section('Mission Status');
      print(`  Missions: ${missions.values.length}`);
      print(`  Objectives: ${mi.objectives.listByMission('*').values.length}`);
      print(`  Risks: ${mi.risk.listByMission('*').values.length}`);
      print(`  Executions: active`);
      return 0;
    }
    case 'objectives': {
      const mi = getMI();
      print('Strategic Objectives:');
      for (const obj of mi.objectives.listByMission('*').values) {
        print(`  [${obj.status}] ${obj.title}`);
      }
      return 0;
    }
    case 'risks': {
      const mi = getMI();
      print('Strategic Risks:');
      for (const risk of mi.risk.listByMission('*').values) {
        print(`  [${risk.status}] ${risk.title} (exposure: ${risk.exposure})`);
      }
      return 0;
    }
    case 'help':
    case undefined:
    case '': {
      print('Usage: orivox mission <subcommand>');
      print('');
      print('Subcommands:');
      print('  create      Create a new mission');
      print('  inspect     Inspect a mission by ID');
      print('  status      Show mission status summary');
      print('  objectives  List strategic objectives');
      print('  risks       List strategic risks');
      return 0;
    }
    default:
      printError(`Unknown subcommand: ${subcommand}`);
      return 2;
  }
};
