# Reasoning Providers

ORIVOX Phase 4.1 provides a replaceable adapter boundary for remote and local
language models. Brain Core does not import or construct a vendor adapter. The
existing synchronous deterministic Brain reasoning contract remains unchanged.

## Providers

| Provider | Default model | Default endpoint | Credential |
|----------|---------------|------------------|------------|
| `noop` | None | None | None |
| `openai` | `gpt-4.1-mini` | `https://api.openai.com/v1` | `OPENAI_API_KEY` |
| `ollama` | `llama3.2` | `http://127.0.0.1:11434` | None |

The provider registry owns descriptors and factories. A later adapter can be
registered without modifying Brain Core.

## Selection

Provider selection uses this precedence:

```text
CLI --provider
  > ORIVOX_PROVIDER
  > workspace provider.name
  > noop
```

`ORIVOX_MODEL` overrides the selected provider's workspace model.
`OLLAMA_HOST` overrides the Ollama workspace endpoint. A command-line override
applies only to that process and never writes workspace configuration.
Workspace Ollama endpoints are restricted to loopback hosts; setting
`OLLAMA_HOST` is the explicit opt-in for a remote Ollama service. Workspace
OpenAI configuration uses the official HTTPS API endpoint.

Examples:

```bash
OPENAI_API_KEY=... ORIVOX_PROVIDER=openai orivox provider status
ORIVOX_PROVIDER=ollama OLLAMA_HOST=http://127.0.0.1:11434 orivox provider test
orivox --provider ollama provider status
orivox --provider openai requirements analyze "Design an order management API"
```

## Workspace Configuration

The existing `.orivox/workspace.json` accepts an optional `provider` object:

```json
{
  "name": "example",
  "version": "0.1.0",
  "path": "/workspace/example",
  "initialized": true,
  "createdAt": "2026-07-27T00:00:00.000Z",
  "updatedAt": "2026-07-27T00:00:00.000Z",
  "provider": {
    "name": "openai",
    "model": "gpt-4.1-mini",
    "endpoint": "https://api.openai.com/v1",
    "timeoutMs": 30000,
    "retry": {
      "maxAttempts": 2,
      "baseDelayMs": 250
    },
    "credentialEnv": "OPENAI_API_KEY"
  }
}
```

`credentialEnv` is an environment-variable name, not a secret value. Unknown
fields such as `apiKey`, `token`, or `password` are rejected by strict workspace
validation. Each registry descriptor owns its permitted credential-variable
name; for OpenAI the workspace reference must be `OPENAI_API_KEY`. A workspace
cannot redirect a provider to an unrelated environment secret.

Timeouts must be from 100 through 300000 milliseconds. Retry attempts must be
from 1 through 5, with a base delay from 0 through 10000 milliseconds. The
default is one attempt, so retries are opt-in.

## Commands

```bash
orivox provider list
orivox provider status
orivox provider test
```

`list` and `status` do not perform network I/O. `status` reports selection
source, model, safe endpoint, timeout, retry policy, credential presence, and
`not-tested` connectivity. `test` is the only provider command that explicitly
checks connectivity. It does not submit repository source, Memory entries, or
Knowledge Repository data.

`requirements analyze` and `requirements session` are explicit reasoning
features. Unless `--deterministic` is supplied, they may send the user-provided
project description and a bounded deterministic summary to the selected
provider. They never attach source files, Workspace data, environment values,
Memory entries, or Knowledge Repository objects. Provider output is accepted
only as strict candidate JSON and is merged as unconfirmed suggestions.

Normal doctor execution is also network-free. Provider configuration problems
are warnings because deterministic operation remains available.

## Result And Fallback Contract

Provider responses map vendor payloads into the ORIVOX `ReasoningResponse`:

- Generated text in `result`.
- Normalized provider and optional model identifiers.
- `deterministic` and `source` provenance.
- Optional normalized token usage and finish reason.
- No raw vendor response object.

The application-layer fallback service accepts only an explicitly composed
`ReasoningRequest` and a deterministic callback. It reports one of:

- `deterministic`: no external provider was selected.
- `ai`: a provider produced the result.
- `deterministic-fallback`: provider reasoning failed and deterministic logic
  produced the result.

Fallback results identify the attempted provider and include a safe structured
error classification. They never claim that failed AI reasoning generated the
deterministic result.

## Error Classifications

The normalized classifications are:

- `NOT_CONFIGURED`
- `MISSING_CREDENTIALS`
- `AUTHENTICATION_FAILED`
- `ENDPOINT_UNREACHABLE`
- `TIMEOUT`
- `RATE_LIMITED`
- `INVALID_RESPONSE`
- `UNSUPPORTED_MODEL`
- `PROVIDER_INTERNAL`
- `INVALID_REQUEST`

Raw fetch errors and vendor response objects are not exposed through these
errors.

## Security Boundary

- Native Node.js `fetch` is used; there is no runtime provider SDK.
- Requests have an abort timeout and a configurable bounded retry policy.
- Explicit request text is limited to 256 KiB.
- Provider responses are streamed into a maximum 1 MiB buffer.
- Endpoint configuration rejects embedded credentials, query parameters, and
  fragments.
- Workspace OpenAI credentials can only be sent to the official API endpoint;
  automatic HTTP redirects are rejected.
- Provider factories receive only their resolved credential value, never the
  complete process environment.
- Structured logging and top-level errors redact secret-shaped values.
- Doctor and status report credential presence only.
- Adapters receive only `task` and `context` strings supplied by the calling
  application service.
- Adapters have no workspace, repository, Memory, or Knowledge Repository
  reference and cannot mutate those systems.
- Requirements provider output cannot set IDs, status, confidence,
  confirmation, timestamps, or persistence behavior.
- Raw Requirements provider output and provider metadata are discarded after
  validation and are never written to Requirements storage.

ORIVOX does not load `.env` files. Secrets remain under the process
environment's existing lifecycle and access controls.
