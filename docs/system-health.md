# System Health and Recovery

ORIVOX uses a local `SystemPatrol` service to inspect runtime integrity without
depending on a reasoning provider or network access. The service returns a
structured report so terminal rendering remains separate from health logic.
The CLI shares one lazy Brain and package-source instance between patrol and
command execution, so repository and index checks inspect the runtime used by
the command rather than a diagnostic copy.

## Status Contract

Each check returns one of three statuses:

- `PASS`: the subsystem satisfies its runtime contract.
- `WARNING`: ORIVOX can continue with reduced or intentionally unavailable
  capability.
- `FAIL`: the subsystem cannot satisfy its runtime contract.

The report status is the most severe check status. Any failure makes the report
fail; otherwise any warning makes it warn. A warning does not produce a failing
process exit code.

## Startup Patrol

Every normal CLI invocation runs the startup patrol before dispatching its
command. `orivox doctor` skips this separate pass because the doctor report
already contains every startup check.

Startup inspection is read-only and checks:

- Workspace initialization and configuration validity.
- Brain module composition.
- Knowledge taxonomy, manifest catalog, and work queue validity.
- Bundled package discovery and checksum integrity.
- Permanent repository records, relationships, and source references.
- Record and relationship index parity with repository state.
- Selected reasoning provider, local configuration, model, safe endpoint,
  credential presence, and an explicit `not tested` connectivity state.
- Working-directory read/write access.
- Package identity, version, and workspace configuration contracts.
- Required runtime files and bundled knowledge data.

The default `noop` reasoning provider reports `WARNING`, not `FAIL`. ORIVOX's
deterministic identity, scope, knowledge, and recommendation features remain
available without provider-backed analysis.

Startup and doctor checks never contact OpenAI or Ollama. Run `orivox provider
test` to make an explicit, timeout-bounded connectivity request. Provider
connectivity and credential failures remain non-fatal to deterministic ORIVOX
features, although the focused connectivity-test command returns an operational
failure when its requested test cannot succeed.

## Doctor Inspection

Run the complete inspection with:

```bash
orivox doctor
```

Doctor includes all startup checks and also verifies:

- Package and lockfile version-metadata consistency.
- Resolution of declared runtime dependencies.
- Source-checkout or installed-package structure.
- Presence and freshness of emitted build output.
- Resolution of relative imports in emitted JavaScript.
- Required commands and command-registry uniqueness.
- Working-directory and emitted-entry filesystem permissions.

The build check maps each source and data file to its emitted artifact, detects
orphaned JavaScript output, and compares file-specific freshness. TypeScript
compilation is enforced separately by the release quality gate.

## Repair Boundary

Startup inspection never repairs state. Doctor is also read-only unless repair
is explicitly requested:

```bash
orivox doctor --repair
```

Supported repairs are deliberately narrow:

- Create missing workspace configuration.
- Preserve invalid `.orivox/workspace.json` content in a timestamped `.bak`
  file, then write valid replacement configuration atomically.
- Rebuild in-memory knowledge indexes if they differ from the loaded permanent
  repository.

Repair does not delete workspace data, fetch dependencies, rebuild the project,
or modify source files. A valid configuration with `initialized: false` is
preserved for explicit operator action. Mutations use an exclusive workspace
lock and publish fully written, synchronized temporary files atomically. A stale
`workspace.json.lock` causes a safe failure rather than speculative recovery.
Checks that cannot be safely repaired return an action the operator can perform
explicitly.

## Exit Codes

CLI exit codes are suitable for scripts and CI:

| Code | Meaning |
|------|---------|
| `0` | Command succeeded; health may include non-fatal warnings. |
| `1` | A health or operational failure occurred. |
| `2` | Command, subcommand, flag, or argument usage was invalid. |

Unexpected top-level errors are printed without a stack trace and exit with
code `1`. Set `ORIVOX_DEBUG` to include the stack trace during diagnosis.

Requirements JSON and Markdown modes suppress the human-readable startup health
report so stdout remains machine-readable. Startup checks still execute and can
still raise the process exit code.

Requirements storage uses independent lock and atomic-write files under
`.orivox/`. Startup, status, help, doctor, and repository construction do not
create these files. `requirements clear` removes only the current analysis;
session reset is an explicit REPL action and does not clear Brain Memory.

## Quality Gate

The release gate is:

```bash
npm run verify
```

It runs TypeScript checking, ESLint, all tests with coverage thresholds,
knowledge verification, an isolated packed-package installation and CLI smoke
test, and the npm dependency audit. GitHub Actions executes the same command on
the minimum supported Node.js 22.13 release, the current Node.js 22 release, and
Node.js 24. Node.js 23 is outside the supported development-tool range.
