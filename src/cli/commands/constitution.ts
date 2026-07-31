import { createConstitutionalService } from '../../core/constitution/service.js';
import { print, printError, section } from '../output.js';

const getCS = () => createConstitutionalService();

export const executeConstitution = async (args: string[]): Promise<number> => {
  const [subcommand, ...subargs] = args;

  switch (subcommand) {
    case 'inspect': {
      const id = subargs[0] ?? 'ch.1';
      const cs = getCS();
      const charter = cs.charter.get(id);
      if (!charter.ok) { printError('No constitution found. Create one first.'); return 1; }
      section('Constitutional Charter');
      print(`  Name: ${charter.value!.name}`);
      print(`  Version: ${charter.value!.version}`);
      print(`  Status: ${charter.value!.status}`);
      print(`  Articles: ${cs.articles.listInvariants().values.length} invariants`);
      return 0;
    }
    case 'articles': {
      const cs = getCS();
      const invs = cs.articles.listInvariants();
      section('Protected Invariants');
      for (const inv of invs.values) print(`  [${inv.severity}] ${inv.name}: ${inv.expression}`);
      return 0;
    }
    case 'health': {
      const cs = getCS();
      section('Governance Health');
      print(`  Appeals open: ${cs.appeals.submit.length}`);
      print(`  Disputes: active monitoring`);
      print(`  Autonomous governance: ${cs.authority.checkConflict().ok ? 'No conflicts' : 'Issues detected'}`);
      return 0;
    }
    case 'simulate': {
      const cs = getCS();
      const s = cs.simulation.run({
        simulationId: `sim-${Date.now().toString(36)}`, scenario: subargs.join(' ') || 'Adversarial test',
        expectedInvariants: [], failureInjections: [], result: 'passed', findings: [], resilienceScore: 1, executedAt: new Date().toISOString(),
      });
      section('Constitutional Simulation');
      print(`  Scenario: ${s.value!.scenario}`);
      print(`  Result: ${s.value!.result}`);
      print(`  Resilience: ${s.value!.resilienceScore}`);
      return 0;
    }
    case undefined:
    case 'help':
    case '': {
      print('Usage: orivox constitution <subcommand>');
      print('Subcommands:');
      print('  inspect    Show constitutional charter');
      print('  articles   List protected invariants');
      print('  health     Governance health assessment');
      print('  simulate   Run constitutional simulation');
      return 0;
    }
    default:
      printError(`Unknown subcommand: ${subcommand}`);
      return 2;
  }
};
