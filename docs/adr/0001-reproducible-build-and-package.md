# ADR 0001: Reproducible Build and Package Boundary

## Status

Accepted.

## Context

The source entry point imported `../../package.json`. From `src/index.ts`, that
path resolved outside the ORIVOX repository, while the emitted file under
`dist/src/` resolved the ORIVOX package. Type checking therefore depended on a
parent-directory file that is not part of the project.

Builds also retained stale output, the lockfile recorded an obsolete binary
path, and the npm package had no explicit content boundary or installation
smoke test.

## Decision

- Resolve package metadata through an infrastructure loader that searches
  parent directories for a package named `orivox`.
- Clean `dist/` before every production build.
- Keep test discovery portable by passing the glob to Node with double quotes.
- Publish only `dist/src`, `dist/data`, documentation, README, and LICENSE.
- Run a production build during `prepack`.
- Verify packages by packing, installing in an isolated temporary directory,
  checking required and forbidden files, and executing installed
  `orivox --help`.
- Keep `package.json` and `package-lock.json` binary paths synchronized.

## Consequences

- Source type checking and emitted runtime execution resolve the same ORIVOX
  metadata without relying on the checkout's parent directory.
- Deleted source files cannot survive as stale compiled tests or modules.
- Published packages exclude TypeScript source and compiled tests.
- Bundled runtime knowledge data is emitted under `dist/data` and included in
  the package boundary.
- Package verification takes longer because it performs a real build and local
  installation.
- CLI startup performs a small local filesystem search for package metadata;
  no network access is involved.
