# Learning Flow

## Responsibility

Learning has two synchronous operations:

| Operation | Destination | Knowledge effect |
|---|---|---|
| `propose(candidate)` | Memory | None |
| `installPackage(packageId, onProgress?)` | Package installer | Installs or upgrades a validated package |

Within the Brain registry, Learning is the only Brain module given the package
installer. It is an installation coordinator, not a record editor, reviewer, or
verification engine. The low-level installer is also exported for composition
and tests, but `Knowledge` itself has no install or mutation method.

## Candidate Proposal Flow

```text
LearningCandidate
      |
      v
case-insensitive exact duplicate checks
      | duplicate
      +----------------------> reject, store nothing
      |
      | unique
      v
create MemoryEntry --> Memory.store()
```

`LearningCandidate` supplies `id`, `category`, `content`, and `tags`. The
candidate ID is not retained; `createMemoryEntry()` assigns a new `mem-<counter>`
ID and current timestamp.

The implemented checks are limited:

- Reject when Memory already contains the same content, ignoring case.
- Reject when content exactly matches a preloaded legacy knowledge string, ignoring case.
- Otherwise create a Memory entry and return `approved: true` and `storedInMemory: true`.

The duplicate set contains all strings from every legacy catalog and every
meaningful authored text field from permanent package records, including
deprecated records, scenarios, profiles, claims, and disagreements. Learning
records the repository revision when building this index. Each proposal performs
an O(1) revision comparison and rebuilds only after repository mutation; a
successful package installation refreshes it immediately. Memory maintains its
own normalized exact-content index. The permanent-record scan is unbounded and
does not use the public search-result limit.

The success reason says the candidate was validated and stored for future
approval, but no semantic, source, schema, factual, or human-review validation
occurs. `approved` means accepted into Memory by these duplicate checks. It does
not mean approved as permanent or verified Knowledge.

There is no implemented promotion path from Memory to a `KnowledgeRecord`.
Candidate proposals still go to Memory and remain there unless cleared.

## Package Installation Flow

```text
Learning.installPackage(packageId)
      |
      v
configured PackageInstaller?
      | no
      +----------------------> failed PackageInstallResult
      |
      | yes
      v
PackageInstaller.install(packageId, onProgress)
      |
      v
load -> validate -> install/upgrade -> rebuild indexes -> integrity check
```

Learning adds no policy before or after the installer call. It returns the
installer's `PackageInstallResult` unchanged. Without a configured installer it
returns `installed: false`, version `unknown`, zero installed counts, no progress
events, and `No knowledge package installer is configured.`

A package load or combined validation failure also returns no progress events.
For a valid package, the installer emits its validation progress stages only
after the combined validator has passed.

`createBrainRegistry()` uses this flow to install
`architecture-foundations` during initialization. Failure aborts Brain registry
creation.

Package installation is the only Learning operation that can change the
process-local knowledge registry. The package has already been authored with
record statuses and evidence. Learning does not create, rewrite, or promote
those values.

## Editorial Boundary

The implemented lifecycle is:

```text
runtime observation or proposal
             |
             v
           Memory

separate human/editorial package authoring
             |
             v
ready package with sources, claims, statuses, and checksum
             |
             v
Learning coordinates validated installation
             |
             v
          Knowledge
```

The middle authoring step is outside the runtime Learning implementation. There
is no automatic conversion from a proposal into package JSON.

## LLM and Verification Boundary

Learning and the package installer have no LLM dependency. An LLM may propose
candidate text, but that text is only eligible for Memory through
`propose()`. It must not be automatically marked verified, converted to a
package, or installed as permanent Knowledge.

Verification is an explicit authored status backed by source claim references
and package review. Runtime validators check that those references are
structurally present; neither Learning nor an LLM verifies their truth.
