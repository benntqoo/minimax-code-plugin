> [!WARNING]
> **This repository is retired and no longer maintained. All ongoing development has moved to [`siltloop`](https://github.com/benntqoo/siltloop) (with built-in MiniMax Code support via `siltloop install --harness minimax`).**
>
> - **New GitHub repository**: https://github.com/benntqoo/siltloop
> - **npm package**: https://www.npmjs.com/package/siltloop (`npm install -g siltloop` or `npx siltloop install --harness minimax`)

<p align="center">
  <img src="docs/images/banner.png" alt="minimax-code-plugin — Local plugins for MiniMax Code" width="100%" />
</p>

<h1 align="center">minimax-code-plugin</h1>

<p align="center">
  <strong>Local plugin source repository for MiniMax Code</strong> — porting three mechanism plugins and two code-review subagents from <code>zcode-plugin</code> (the ZCode plugin marketplace) into MiniMax Code local plugins: install once, dispatch hooks directly, no per-repo trust toggling.
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-f59e0b.svg" alt="License: MIT" /></a>
  <img src="https://img.shields.io/badge/platform-MiniMax%20Code-2563eb" alt="Platform: MiniMax Code" />
  <img src="https://img.shields.io/badge/plugins-4%20local%20packages-7c3aed" alt="Plugins: 4 local packages" />
  <img src="https://img.shields.io/badge/hooks-node%20process-d97706" alt="Hooks: node process" />
</p>

<p align="center">
  <strong>English</strong> · <a href="README.md">简体中文</a>
</p>

Each of the four plugins is a standalone package and can be enabled or disabled independently.

---

## Highlights

- **Four standalone local plugin packages**: covers experience distillation (`skill-forge`), memory loop (`memory-loop`), project guardrails (`project-guardrails`), and dual-axis read-only code review (`review-agents`).
- **Install once, no per-repo trust gate**: user-level local plugins read project declarations on the repo's behalf, avoiding manual per-project hook trust toggles that reset whenever declarations change.
- **Host-contract verification**: `contract-check.mjs` checks manifests, hook events, handler fields, and `timeout` limits directly against the runtime's built-in authoritative references, catching gaps that static allowlists miss.
- **Guarded PowerShell installer**: `scripts/install.ps1` runs static validation, overwrite checks, hardcoded-path scanning, and post-install re-validation.
- **Tracked upstream alignment**: documents every contract and design difference from [`zcode-plugin`](https://github.com/benntqoo/zcode-plugin) so drift can be diffed cleanly over time.

---

## Quick install

```powershell
powershell -ExecutionPolicy Bypass -File scripts\install.ps1
```

Installs to `<DataDir>/plugins/<name>/` by default. For a different data directory, pass `-DataDir '<other-data-dir>/.minimax'`.

The script performs four steps:

1. Runs `scripts/validate.mjs` — **aborts if static validation fails**
2. Copies each package to `<DataDir>/plugins/<name>/` (overwrites only if an existing folder holds the same plugin name; otherwise stops and asks)
3. Verifies no hardcoded absolute local paths exist in the package (plugin root is injected at runtime)
4. Re-validates the installed output

**Two steps after installation:**

- MiniMax Code **auto-scans** local plugins — open `Settings → Plugins → Local` and confirm all four appear with no scan diagnostics.
- **Start a new session** — hook configuration is snapshotted at session start; running sessions do not hot-reload.

---

## Plugins

| Plugin | One-liner | Hooks |
|---|---|---|
| [`skill-forge`](plugins/skill-forge/README.md) | After multi-step tasks, automatically distill reusable practices into **project-level** skills and fix existing skills in passing | `Stop` + `SessionStart(compact\|clear)` |
| [`memory-loop`](plugins/memory-loop/README.md) | Closing the memory loop: the agent writes fact candidates with `memory-add` at close-out → `memory-loop` distills them into `MEMORY.md` → auto-injected at session start | `SessionStart` |
| [`project-guardrails`](plugins/project-guardrails/README.md) | Per-project conventions, tool rules, and session-start handoff-ledger index read by a **user-level** plugin | `SessionStart` ×2 + `PreToolUse` |
| [`review-agents`](plugins/review-agents/README.md) | Two read-only code-review subagents (Standards / Spec axes) ported from the upstream reviewer definitions | None (Agent-only package) |

---

## Plugin details

### skill-forge

Automatically distills reusable practices from multi-step tasks into project-level skills (`<repo>/.minimax/skills/`) and patches existing skills during use. Ships `skill-forge` and `skill-audit` skills plus `Stop` nudge and `SessionStart(compact|clear)` re-injection hooks. See [`plugins/skill-forge/README.md`](plugins/skill-forge/README.md).

### memory-loop

Closes the memory loop: at close-out the agent writes durable facts into the candidate inbox (`<repo>/.agents/memory/inbox/`) via the `memory-add` skill, `memory-loop` distills them into `MEMORY.md` on demand, and the `SessionStart` hook injects `MEMORY.md` into new sessions. See [`plugins/memory-loop/README.md`](plugins/memory-loop/README.md).

### project-guardrails

Reads project declarations on behalf of the repo as a user-level plugin: injects project conventions (`context[]`) and the handoff-ledger index at session start, and applies `deny`/`ask` tool rules before tool execution. Works zero-config; declarations live in `<repo>/.agents/guardrails.json` (fallback `.minimax/`). Ships the `guardrails` skill. See [`plugins/project-guardrails/README.md`](plugins/project-guardrails/README.md).

### review-agents

Two read-only code-review subagents: `standards-reviewer` checks diffs against repo conventions and a code-smell baseline; `spec-reviewer` compares diffs against the original requirement for missing, extra, or wrong behavior. Agent-only package (no hooks or skills); requires host support for plugin subagents. See [`plugins/review-agents/README.md`](plugins/review-agents/README.md).

> Scope note: `review-agents` is a general-purpose review package; the JTStudio review workflow is handled by `jtstudio-code-review` in [`zcode-plugin`](https://github.com/benntqoo/zcode-plugin), and MiniMax does not perform JTStudio review execution.

### Differences from ZCode (porting notes)

| Item | ZCode | MiniMax Code (this repo) |
|---|---|---|
| Manifest | `.zcode-plugin/plugin.json` | `.minimax-plugin/plugin.json` |
| Hook handler | `type:"process"` + `args[]` + `timeoutMs` | `type:"command"` + `commandWindows` + `timeout` (**seconds**, 1–10) |
| Plugin root var | `${ZCODE_PLUGIN_ROOT}` | `${PLUGIN_ROOT}` / `${PLUGIN_DATA}` |
| Tool names | `Edit` / `Write` | Native lowercase `edit` / `write` |
| Command entry | Slash commands `/skill-forge`, etc. | **No command capability** → Skill + description trigger |
| Project-level skills | `<repo>/.zcode/skills/` | `<repo>/.minimax/skills/` |
| Project-level hooks | Pending trust by default | Must be toggled on manually in `Settings → Hooks → Project`; resets on edit |
| Project-root markers | `.git` / `.zcode` / `.agents` | `.git` / `.minimax` / `.agents` |

**Two design-level changes** (not mechanical replacements):

1. **`skill-forge` moves from resident user-level `AGENTS.md` rules to semantic skill triggering.**
   MiniMax Code only auto-reads `AGENTS.md` at the **project root**; there is no equivalent user-level resident-rules entry. To keep the three iron rules always resident, copy them into your project root `AGENTS.md`.

2. **`memory-loop` performs no automatic capture.**
   Earlier versions (including this repo's initial 11-28 port) used a `Stop` hook capturing the first 400 characters of each reply as a candidate. Upstream retired this in 1.1.0 — over 90% of auto-captured items were truncated report openings, and raw candidates risked leaking into public git repos. This repo matches upstream: **the agent writes candidates at close-out with `memory-add`** (one fact per file in `<repo>/.agents/memory/inbox/`), `memory-loop` distills on demand, and the hook only runs `SessionStart` injection. `inbox/`, `candidates.jsonl`, and `state.json` are gitignored at the root; public repos only commit the distilled `MEMORY.md`.

See each plugin's `README.md` for its line-by-line difference table (in Chinese).

---

## Directory structure

```text
minimax-code-plugin/
├── plugins/
│   ├── skill-forge/            Each plugin is a standalone package
│   │   ├── .minimax-plugin/plugin.json
│   │   ├── icon.png / icon-dark.png
│   │   ├── skills/<name>/SKILL.md
│   │   ├── hooks/hooks.json + *.mjs
│   │   └── README.md           Port notes and difference table
│   ├── memory-loop/
│   ├── project-guardrails/
│   └── review-agents/          Agent-only: agents/<name>.md, no hooks or skills
├── scripts/
│   ├── validate.mjs            Static validation (manifest/JSON/icons/size/syntax)
│   ├── contract-check.mjs      Host-contract checks against built-in reference specs
│   ├── test-hooks.mjs          Direct hook invocation tests (28 assertions)
│   └── install.ps1             Validate → copy to data dir → path check → re-validate
├── .minimax/skills/            Project-level skills specific to this repo
├── docs/images/banner.png      Repository banner asset
├── NOTICE.md                   Upstream attribution and porting changelog
└── LICENSE                     MIT
```

---

## Self-check & tests

```powershell
node scripts\validate.mjs        # static check: manifest / JSON / icons / size limits / script syntax
node scripts\contract-check.mjs   # host-contract check: executable checks copied from official contract rules
node scripts\test-hooks.mjs      # direct hook tests: 28 assertions, no install or new session required
```

The allowlist in `validate.mjs` reflects this repo's own assumptions — **passing `validate` only means passing self-checks, not matching the host contract**.
`contract-check.mjs` checks directly against the runtime's built-in references (`plugin-creator/references/local-plugin-v1.md` and `local-plugin-hooks.md`: manifest fields, event table, handler field allowlist, `timeout` 1–10s, matcher semantics, size and path limits) — it caught issues like `exampleQueries` exceeding the 0–3 limit. Those reference files live inside the runtime built-in skill rather than this repo; re-verify the constants in `contract-check.mjs` after upgrading the host.

End-to-end verification after installing:

1. Start a new session and check the top for `[guardrails]` / `[entrypoints]` / `[memory-loop]` / `[skill-forge]` injection blocks. `[memory-loop]` emits every session (plugin root + how to add facts); `[guardrails]` requires `context[]` in `guardrails.json`; `[entrypoints]` requires a handoff-ledger carrier; `[skill-forge]` emits only after compact/clear.
2. Try a blocked action — for example, if `npm install` is denied in config, running it via `bash` should show the `[guardrails]` deny reason.
3. Run a multi-step debugging task and watch for writes into `<project>/.minimax/skills/` at close-out.

### Known limitations

- **Hook processes depend on Node** (verified locally on v22.16.0). MiniMax does not guarantee a bundled standalone Node executable and relies on `node` on `PATH`.
- **Hook configuration is snapshotted at session start** — start a new session after installing or updating.
- **Fail-open is intentional**: missing config, broken JSON, or bad regexes all pass through so the session is never locked up. This is a guardrail against mistakes, not a security boundary. Telemetry distinguishes real passes (`pass`) from top-level fallback passes (`fail_open`, with error summary) in `${PLUGIN_DATA}/telemetry.jsonl`.
- **Memory candidate quality depends on the agent** — without auto-capture, the model decides what to record and how accurately; distillation still filters candidates.
- **Process startup overhead on `PreToolUse` is real** — dozens of tool calls in a turn can add seconds of latency. Narrowing the matcher in `hooks.json` to `"bash|write|edit"` speeds it up, but rules targeting other tools (`task`, `web_fetch`, `read`, etc.) will **silently stop firing**.
- **Hard injection-size caps**: `project-guardrails` caps `context[]` injection at ≤ 20,000 chars and `entrypoints` at ≤ 6,000 chars; `memory-loop` caps `MEMORY.md` at ≤ 4,000 chars. The host kills hook processes if stdout exceeds 64 KiB, which would otherwise silently drop the entire injection.
- **Out of scope**: `impeccable` (upstream vendored plugin with a binary engine) is not ported here. Upstream's `taste-skill` was removed from the marketplace (`a127787`).

---

## Documentation

| Looking for | Go to |
|---|---|
| `skill-forge` port notes & difference table | [plugins/skill-forge/README.md](plugins/skill-forge/README.md) |
| `memory-loop` port notes & difference table | [plugins/memory-loop/README.md](plugins/memory-loop/README.md) |
| `project-guardrails` port notes & difference table | [plugins/project-guardrails/README.md](plugins/project-guardrails/README.md) |
| `review-agents` port notes & usage | [plugins/review-agents/README.md](plugins/review-agents/README.md) |
| Upstream attribution, baseline & porting changelog | [NOTICE.md](NOTICE.md) |
| Handoff document (todo ledger + log segments) | [HANDOFF.md](.agents/HANDOFF.md) |
| Long-term memory carrier | [MEMORY.md](.agents/memory/MEMORY.md) |

---

## Contributing

PRs and issues are welcome. After modifying plugins or hooks, ensure all three checks pass:

```powershell
node scripts\validate.mjs
node scripts\contract-check.mjs
node scripts\test-hooks.mjs
```

When syncing fixes from upstream [`zcode-plugin`](https://github.com/benntqoo/zcode-plugin), diff against the baseline recorded in [NOTICE.md](NOTICE.md) and reference the upstream commit hash in your commit message.

---

## License

**MIT** — see [LICENSE](LICENSE).

The three mechanism plugins (`skill-forge`, `memory-loop`, `project-guardrails`) are ported from upstream [`zcode-plugin`](https://github.com/benntqoo/zcode-plugin) (**MIT**, Copyright (c) 2026 Jrtou). Full attribution and porting changelog live in [NOTICE.md](NOTICE.md).

---

<p align="center">
  Made by <a href="https://jtstudiotw.com"><strong>JTStudioTW</strong></a> ·
  Upstream source: <a href="https://github.com/benntqoo/zcode-plugin"><strong>zcode-plugin</strong></a> (ports <code>skill-forge</code>, <code>memory-loop</code>, <code>project-guardrails</code>, and review subagents to MiniMax Code)
</p>
