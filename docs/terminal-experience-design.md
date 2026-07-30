# ORIVOX Terminal Experience Design

**Initiative:** Terminal Experience (TX)
**Status:** Product Initiative
**Priority:** High
**Scope:** UX and product vision only
**Roadmap Impact:** None
**Architecture Impact:** None
**AI Layer Impact:** None
**Requirements Core Impact:** None

---

## 1. Purpose

This document defines the long-term terminal experience vision for ORIVOX.

The goal is to make ORIVOX feel like a premium AI architecture platform inside
the terminal, not a traditional command-line application.

This initiative must not change the official implementation roadmap. It should
guide future UX decisions while preserving the existing architecture, module
boundaries, and phase order.

---

## 2. UX Philosophy

ORIVOX should feel like an architecture console: calm, intelligent, precise,
and fast.

The terminal should help users understand:

- Where they are
- What ORIVOX knows
- What ORIVOX is doing
- What needs attention
- What action is useful next

The experience should support both first-time users and long engineering
sessions. It should be visually polished without becoming noisy.

Core principles:

- Keep `orivox>` as the primary interactive identity.
- Show modes as context, not as separate applications.
- Prefer clear structure over decorative output.
- Prefer keyboard-first workflows.
- Preserve plain CLI behavior for scripts and CI.
- Never require an AI provider for the terminal experience to work.

---

## 3. Product Identity

ORIVOX should have a unique identity:

```text
ORIVOX Architect Console
```

Design tone:

- Premium
- Technical
- Calm
- Direct
- System-aware
- Architecture-focused

ORIVOX should not copy Claude Code, Hermes Agent, LazyGit, OpenCode, or VS Code.
It may learn from their interaction patterns, but the visual identity should be
distinct: an architecture cockpit for software design work.

---

## 4. Information Hierarchy

Terminal information should be ordered by user usefulness.

Primary hierarchy:

1. Product identity
2. Current mode
3. Current task or next question
4. Workspace readiness
5. Requirements or architecture state
6. Provider status
7. Suggested actions
8. Detailed output
9. Diagnostics

Default screens should not show every possible detail. They should show enough
state to make the next decision obvious.

---

## 5. Global Layout Model

ORIVOX should use a consistent terminal layout made of reusable panels.

```text
+--------------------------------------------------------------+
| ORIVOX Architect Console                 workspace / provider |
+--------------------------------------------------------------+
| Context                                                      |
| Current mode, project state, active task, warnings            |
+--------------------------------------------------------------+
| Content                                                      |
| Reports, questions, dashboard widgets, progress, results      |
+--------------------------------------------------------------+
| Actions                                                      |
| Suggested commands or next useful steps                       |
+--------------------------------------------------------------+
| orivox> _                                                    |
+--------------------------------------------------------------+
```

Rules:

- The prompt remains `orivox>`.
- Modes are shown in panels above the prompt.
- Full-screen takeover should be avoided unless there is a strong reason.
- Non-TTY output must remain stable and automation-friendly.

---

## 6. Startup Experience

The startup screen is the first impression. It should immediately communicate
that ORIVOX is ready, scoped, and trustworthy.

Startup goals:

- Show identity.
- Show workspace state.
- Show deterministic engine readiness.
- Show provider state without unnecessary network calls.
- Show the next useful action.

### 6.1 Normal Startup

```text
  ORIVOX
  Software Architect Console

+---------------------- Architect Console ----------------------+
| Workspace       initialized                                   |
| Requirements    ready                                         |
| Knowledge        loaded                                       |
| Memory           ready                                        |
| AI Provider      noop, deterministic fallback ready            |
+---------------------------------------------------------------+

Suggested
  > Describe your project
  > Open command palette
  > Run system doctor

Press / for command palette, or type a project description.

orivox>
```

### 6.2 Workspace Not Initialized

```text
  ORIVOX
  Software Architect Console

+------------------------ Setup Required -----------------------+
| Workspace       not initialized                               |
| Impact          project state cannot be saved yet              |
| Next action     initialize workspace                           |
+---------------------------------------------------------------+

Suggested
  > init
  > doctor --repair
  > help

orivox>
```

### 6.3 Provider Configured

```text
+---------------------- Architect Console ----------------------+
| Workspace       initialized                                   |
| AI Provider      openai / gpt-4.1-mini                         |
| Connectivity     not tested                                    |
| Fallback         deterministic mode ready                      |
+---------------------------------------------------------------+
```

### 6.4 Provider Unavailable

```text
+------------------------ Provider Notice ----------------------+
| AI Provider      openai                                       |
| Status           credentials missing                           |
| Fallback         deterministic reasoning available             |
+---------------------------------------------------------------+
```

---

## 7. Workspace Experience

The workspace screen should behave like a lightweight project dashboard.

```text
+--------------------------- Workspace -------------------------+
| Name             payment-platform                             |
| Path             /workspace/payment-platform                   |
| Status           initialized                                  |
| Last analysis    requirements-analysis-a91c42e7                |
+---------------------------------------------------------------+

+------------------------- Project State -----------------------+
| Requirements     NEEDS_CLARIFICATION                          |
| Open questions   4                                             |
| Confidence       0.72                                          |
| Mode             DETERMINISTIC                                 |
+---------------------------------------------------------------+

Actions
  > Continue requirements session
  > Show open questions
  > Export requirements
  > Run doctor

orivox>
```

Workspace UX rules:

- Show only local project state.
- Do not expose secrets or provider internals.
- Make save/persistence state obvious.
- Keep workspace and requirements state visually separate.

---

## 8. Dashboard

The dashboard is a future navigation surface. It should summarize the project
without forcing users into a full-screen app.

```text
+------------------------ ORIVOX Dashboard ---------------------+
| Workspace          payment-platform                            |
| Architecture       not generated                               |
| Requirements       NEEDS_CLARIFICATION                         |
| Provider           noop                                        |
| Health             PASS with warnings                          |
+---------------------------------------------------------------+

+---------------- Requirements ---------------+ +---- Provider ----+
| Goal              present                    | | Selected  noop    |
| Actors            missing                    | | AI calls  off     |
| Functional reqs   3                          | | Fallback  ready   |
| Questions         4 open                     | | Health    local   |
+---------------------------------------------+ +------------------+

+--------------------- Suggested Next Step ---------------------+
| Continue Requirements Session to resolve missing actors.        |
+---------------------------------------------------------------+

orivox>
```

Dashboard rules:

- It should be optional.
- It should not replace direct commands.
- It should never block command-line automation.
- It should degrade cleanly on small terminals.

---

## 9. Navigation

Navigation should be centered around the command palette.

Primary entry points:

- Type a natural-language project description.
- Press `/` to open the command palette.
- Type explicit CLI commands.

Navigation flow:

```text
Start ORIVOX
  -> Startup summary
  -> User types project description or presses /
  -> Command palette opens
  -> User selects action
  -> ORIVOX executes action
  -> Prompt returns to orivox>
```

Modes should not change the primary prompt.

```text
orivox> /session

+----------------------- Requirements Mode ---------------------+
| Status           NEEDS_CLARIFICATION                           |
| Open questions   3                                             |
| Next question    Who are the primary users of this system?      |
+---------------------------------------------------------------+

orivox>
```

---

## 10. Command Palette

The command palette is the main modern interaction primitive.

Goals:

- Search-first command discovery
- Keyboard-only usage
- Clear action labels
- Stable behavior across modes
- Minimal cognitive load

Wireframe:

```text
+----------------------- ORIVOX Architect ----------------------+
| Search command... req                                          |
+---------------------------------------------------------------+
| > Analyze Requirements      Analyze project description         |
|   Requirements Session      Guided discovery mode               |
|   Open Questions            Show unresolved questions           |
|   Export Requirements       Export JSON or Markdown             |
|   System Status             Workspace and provider state        |
+---------------------------------------------------------------+
| Up/Down move   Enter select   Esc close   type to search        |
+---------------------------------------------------------------+
```

Command groups:

- Requirements
- Architecture
- Knowledge
- Provider
- Workspace
- System
- Help

Label rules:

- Use human-readable labels first.
- Keep command syntax secondary.
- Prefer verbs: Analyze, Continue, Show, Export, Run, Inspect.
- Avoid exposing implementation names.

---

## 11. Requirements Mode

Requirements should feel like a guided mode inside ORIVOX, not a separate REPL.

The prompt remains:

```text
orivox>
```

Mode context is shown in a panel:

```text
+----------------------- Requirements Mode ---------------------+
| Status           NEEDS_CLARIFICATION                           |
| Open questions   3                                             |
| Next question    Who are the primary users of this system?      |
| Hint             type /menu for actions                         |
+---------------------------------------------------------------+

orivox>
```

After an answer:

```text
+------------------------ Analysis Updated ---------------------+
| Captured         actors                                       |
| Remaining        2 questions                                  |
| Next question    What constraints must the system follow?      |
+---------------------------------------------------------------+
```

Requirements mode rules:

- Do not rename the prompt to `requirements>`.
- Keep session state visible.
- Show the next question clearly.
- Keep save/export/menu actions discoverable.
- Preserve existing `orivox requirements ...` command compatibility.

---

## 12. Status Bar

A future status bar should provide compact state without overwhelming the user.

Wide layout:

```text
ORIVOX | workspace: payment-platform | req: needs-clarification | ai: noop | health: pass
orivox>
```

Compact layout:

```text
ORIVOX | req: partial | ai: noop
orivox>
```

Rules:

- Never hide user input.
- Never animate continuously.
- Use short labels.
- Use color only as enhancement, never as the only meaning.
- Hide low-priority fields on narrow terminals.

---

## 13. Widget Catalog

Widgets are reusable terminal blocks. They should be pure presentation and not
own business logic.

### 13.1 Identity Widget

```text
+---------- ORIVOX ----------+
| Software Architect Console  |
+----------------------------+
```

### 13.2 Workspace Widget

```text
+--------- Workspace --------+
| Name       payment-api      |
| Status     initialized      |
| Path       ./payment-api    |
+----------------------------+
```

### 13.3 Provider Widget

```text
+---------- Provider --------+
| Selected    noop            |
| AI          disabled        |
| Fallback    deterministic   |
+----------------------------+
```

### 13.4 Requirements Widget

```text
+-------- Requirements ------+
| Status      PARTIAL         |
| Goal        present         |
| Actors      2               |
| Questions   4 open          |
+----------------------------+
```

### 13.5 Health Widget

```text
+----------- Health ---------+
| Startup     PASS            |
| Workspace   OK              |
| Knowledge   OK              |
| Provider    warning         |
+----------------------------+
```

### 13.6 Progress Widget

```text
+---------- Analyzing -------+
| Input          parsed       |
| Requirements   extracted    |
| Validation     running      |
| [#######---]    70%         |
+----------------------------+
```

### 13.7 Warning Widget

```text
+----------- Notice ---------+
| AI provider is not active.  |
| Deterministic mode ready.   |
+----------------------------+
```

### 13.8 Next Action Widget

```text
+---------------- Next Step ----------------+
| Continue Requirements Session to clarify   |
| missing actors and constraints.            |
+-------------------------------------------+
```

---

## 14. Component Catalog

### 14.1 Frame

```text
+---------- Title ----------+
| Content                   |
+---------------------------+
```

### 14.2 Section Header

```text
Requirements
------------------------------------------------------------
```

### 14.3 Command Row

```text
> Analyze Requirements      Analyze project description
```

### 14.4 Key Hint

```text
Up/Down move   Enter select   Esc close   / palette
```

### 14.5 Status Pair

```text
Workspace       initialized
Provider        noop
```

### 14.6 Severity Label

```text
PASS
WARNING
ERROR
CRITICAL
```

### 14.7 Empty State

```text
No requirements analysis found.

Suggested
  > Analyze Requirements
  > Start Requirements Session
```

### 14.8 Confirmation Prompt

```text
Clear requirements analysis?

This cannot be undone.

Type "yes" to continue:
```

---

## 15. Theme Specification

ORIVOX should support a theme system in the future without tying presentation to
business logic.

Default theme: **Architect Dark**

Intent:

- Premium
- Focused
- Low-noise
- Comfortable for long sessions

Token model:

```text
brand.primary       cyan
brand.accent        green
text.primary        white
text.secondary      dim
state.success       green
state.warning       yellow
state.error         red
surface.border      dim
selection.marker    green
```

Accessibility theme: **No Color**

Requirements:

- Works with `NO_COLOR=1`.
- Uses words, spacing, and symbols instead of relying on color.
- Keeps JSON and Markdown output untouched.

Future themes:

- Architect Dark
- Paper Light
- High Contrast
- Minimal Monochrome
- Focus Mode

---

## 16. Keyboard Shortcuts

Global shortcuts:

```text
/              Open command palette
Esc            Close palette or cancel transient UI
Ctrl+C         Exit current operation or shell
Up / Down      Navigate list or history
Enter          Select or submit input
Backspace      Edit search/input
```

Future shortcuts:

```text
Ctrl+K         Open command palette
Ctrl+L         Clear screen
Ctrl+R         Search command history
Tab            Complete command or cycle suggestion
Shift+Tab      Reverse cycle suggestion
?              Context help
```

Shortcut rules:

- `/` remains the primary shortcut because it is visible and terminal-friendly.
- `Ctrl+K` may be added later for command-palette familiarity.
- Shortcuts must never prevent users from typing project descriptions.
- Every shortcut must have a visible command alternative.

---

## 17. Responsive Terminal Layout

Terminal width categories:

```text
Compact        < 70 columns
Standard       70-119 columns
Wide           >= 120 columns
```

Compact:

```text
ORIVOX
Workspace: ready
Requirements: partial
AI: noop

orivox>
```

Standard:

```text
+---------------- ORIVOX ----------------+
| Workspace ready                         |
| Requirements partial                    |
| AI noop                                 |
+----------------------------------------+
```

Wide:

```text
+------ Workspace ------+ +---- Requirements ----+ +---- Provider ----+
| initialized           | | partial              | | noop             |
| payment-api           | | 4 questions          | | fallback ready   |
+-----------------------+ +----------------------+ +------------------+
```

Rules:

- Never require horizontal scrolling.
- Truncate long paths and questions.
- Prefer one-column layout under 70 columns.
- Use multiple columns only when width allows.

---

## 18. Progress Visualization

Progress should be honest. ORIVOX should not fake precision.

For known bounded work:

```text
Validation
[########--] 80%
```

For unknown duration:

```text
Running provider health check...
Current step: waiting for response
```

Rules:

- No fake percentages for unknown work.
- Always show the current step.
- Stop animations cleanly.
- Disable animation in non-TTY output.

---

## 19. Animation Guidelines

Animation should be subtle and optional.

Allowed:

- Small spinner for waiting
- Temporary selected-row highlight
- Controlled panel refresh
- One-time startup reveal

Avoid:

- Fake typing effects
- Excessive AI thinking theatrics
- Constant moving gradients
- Large screen flicker
- Animation in CI or non-TTY mode

Rules:

- Disable animation when not TTY.
- Disable animation when `NO_COLOR=1` if it harms readability.
- Prefer clarity over spectacle.

---

## 20. Accessibility

Accessibility requirements:

- Full keyboard support
- No mouse requirement
- No color-only meaning
- Clear status labels
- Works with `NO_COLOR=1`
- Works on small terminals
- Avoid excessive redraw flicker
- Keep output copyable
- Keep machine-readable output stable

Unicode policy:

- Unicode borders may be used in rich TTY mode.
- ASCII fallback should be available long-term.
- JSON and Markdown outputs must stay plain and deterministic.

---

## 21. Non-TTY Behavior

When output is piped or captured, ORIVOX must behave like a reliable CLI.

TTY mode:

```text
+----------- UI Panel -----------+
| Rich terminal experience        |
+--------------------------------+
```

Non-TTY mode:

```text
Workspace: initialized
Requirements: PARTIAL
Provider: noop
```

Rules:

- No interactive menu when not TTY.
- No cursor-control sequences.
- No animation.
- JSON and Markdown output must remain stable.
- UX improvements must not break automation.

---

## 22. Future Evolution Strategy

### Stage 1: Polish Existing CLI

Goal:

- Improve the current interactive experience without architecture changes.

Deliverables:

- Modern command palette
- Unified `orivox>` prompt
- Requirements mode panel
- Cleaner startup summary

### Stage 2: Terminal Design System

Goal:

- Extract reusable, testable presentation primitives.

Deliverables:

- Frame renderer
- Status widget
- Command row
- Progress widget
- Theme tokens

### Stage 3: Dashboard Mode

Goal:

- Add an optional project overview screen.

Deliverables:

- Workspace overview
- Requirements overview
- Provider overview
- Suggested next action

### Stage 4: Advanced TUI Evaluation

Goal:

- Evaluate whether richer TUI libraries are justified.

Possible tools:

- Native renderer continuation
- Ink
- Blessed

Decision rule:

- Continue native rendering while needs remain simple.
- Adopt a library only when layout complexity justifies dependency cost.

### Stage 5: Product-Level Console

Goal:

- Make ORIVOX feel like a complete architecture platform in the terminal.

Future possibilities:

- Session timeline
- Architecture decision workspace
- Requirements review board
- Provider diagnostics panel
- Export preview
- Guided project intake
- Context visibility dashboard

---

## 23. Implementation Guardrails

Future TX work must follow these constraints:

- Do not modify AI Layer architecture.
- Do not modify Requirements Core behavior.
- Do not change the phase implementation order.
- Do not require AI provider availability.
- Do not break existing commands.
- Do not break scripts or CI.
- Keep deterministic output stable.
- Keep machine-readable output clean.
- Keep `orivox>` as the primary interactive identity.

---

## 24. North Star

The ideal ORIVOX session should feel like this:

```text
ORIVOX starts.
It shows project state clearly.
The user presses /.
A polished command palette opens.
The user selects Requirements Session.
ORIVOX asks focused architecture questions.
The prompt remains orivox>.
Progress is visible but calm.
The user always knows the next useful action.
The terminal feels premium, fast, and trustworthy.
```

Product direction:

```text
ORIVOX is not just a CLI.
ORIVOX is an architecture console inside the terminal.
```
