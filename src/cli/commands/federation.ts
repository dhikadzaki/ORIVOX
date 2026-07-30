import { createFederationFacade } from '../../application/federation/federation-facade.js';
import { print, printError, section } from '../output.js';

export const executeFederation = async (args: string[]): Promise<number> => {
  const [subcommand] = args;
  const facade = createFederationFacade();

  switch (subcommand) {
    case 'status': {
      section('Federation Status');
      const orgs = facade.federation.listOrganizations();
      const orgCount = orgs.values.length;
      print(`  Organizations: ${orgCount}`);
      if (orgCount > 0) {
        const orgId = orgs.values[0].organizationId;
        const tenants = facade.federation.listTenants(orgId);
        print(`  Tenants: ${tenants.values.length}`);
      }
      return 0;
    }
    case 'help':
    case undefined:
    case '': {
      print('Usage: orivox federation <status>');
      print('');
      print('Subcommands:');
      print('  status    Display federation status summary');
      return 0;
    }
    default: {
      printError(`Unknown federation subcommand: ${subcommand}`);
      print('Run `orivox federation help` for usage.');
      return 2;
    }
  }
};
