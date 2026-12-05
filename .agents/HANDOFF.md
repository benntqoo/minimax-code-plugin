# HANDOFF

本仓 = MiniMax Code 的本地插件源码仓（`skill-forge` / `memory-loop` / `project-guardrails`，
移植自 ZCode 的 `zcode-plugin`）。

**真值载体优先**：规则看 `AGENTS.md`（本仓尚未建立），待办看本文件，细节看 `README.md`
与各插件自己的 `README.md`，长期事实看 `.agents/memory/MEMORY.md`。

> 本文件同时是 project-guardrails 的**账本载体**：`## 待办` 段下的表格会被 `SessionStart`
> 钩子投影成会话开场的账本索引（只投影未完成行，正文靠 `Read` 回填）。

## 待办

| 状态 | 事项 | 备注 |
|---|---|---|
| 🔴 | 宿主实测 skill-forge 的 Stop 钩子 | 新会话里做一个 5+ 步的多步任务，看收尾有没有「该沉淀成技能了」的提醒；同一 session 只推一次（节流）。直调测试覆盖过，**尚未经过宿主**。 |
| 🔴 | ~~宿主实测 project-guardrails 的 SessionStart 注入~~ | ~~2026-12-06 已在宿主验证通过：新会话开场真的注入了 `[entrypoints]` 账本索引 + 体量摘要（`session-entrypoints.mjs`，已装 1.1.0），注入里的行号范围/项数/体量与**改动前**的本文件逐项吻合（12-23 行 / 6 项 / 40 行）。`[guardrails]` 未出现属预期（本仓无 `.agents/guardrails.json` 的 `context[]`）—— 即 `session-rules.mjs` 这条 SessionStart 仍未在宿主验过~~ |
| 🟡 | ~~重装后核对已装态契约~~ | ~~2026-12-06 已验证：`node scripts\contract-check.mjs "<DataDir>\plugins"` 372 项 0 项不符（重装前的 exampleQueries 4 条已修成 3 条）~~ |
| 🟡 | 扫其它仓库的 guardrails.json 有无跨字段写法 | A 组改成**逐字段匹配**后，把两个字段拼起来匹配的正则会**静默失效** —— 其它仓库若有这种写法，规则会突然不生效。 |
| 🟡 | 跟踪社区 PR #90 / #91 / #92 的 CI | 三个 PR 仍 OPEN（2026-12-06 重推到 1.1.0）：#90 skill-forge、#91 memory-loop、#92 project-guardrails。等上游 CI 跑完看维护者意见。 |
| ⏳ | 钩子运行时行为的完整实测 | 契约核对只管包体与清单，不管运行时行为；11 个事件里已在宿主验过 `SessionStart`（memory-loop 的记忆注入、project-guardrails 的 `[entrypoints]` 账本索引）与 `PreToolUse`（project-guardrails 的 deny），其余待实测。 |

## 2026-12-06

### 现状

- 三个插件已同步上游 `zcode-plugin` 基线 `2e32ca5` 之后的行为，版本 **1.1.0**；
  memory-loop 改成「agent 收尾用 `memory-add` 写事实 → `memory-loop` 技能蒸馏 → `SessionStart` 注入」。
- 本仓已推送：`3de4d06`（主同步，31 文件）、`d86ae16`（pg 技能文档的逐字段匹配描述）、
  `8c0ef89`（`exampleQueries` 修契约违规 + 新增 `scripts/contract-check.mjs`）、
  `98ee268`（contract-check 的 matcher 目标修正）。
- 社区仓 `MiniMax-AI/MiniMax-Code-Plugins` 的三个 PR 已重推到 1.1.0。

### 本轮的验证手段

- `node scripts/validate.mjs`（仓库自检）、`node scripts/contract-check.mjs`（对照宿主契约逐条查，
  372 项）、`node scripts/test-hooks.mjs`（21 项直调断言）——三者全绿。
- 宿主侧已验到两个 `SessionStart` 注入块真的到了会话里：memory-loop 的 `[memory-loop]`、
  project-guardrails 的 `[entrypoints]`（账本索引 + 体量）；其余钩子仍待实测。

### 补记1：PreToolUse deny 宿主实测通过

- 新建 `.agents/guardrails.json`（此前本仓无此文件）：`bash` 上一条 `deny`，
  pattern `\bnpm(\.cmd|\.ps1)?\s+(install|i|add)\b`。未写 `entrypoints` 键 —— 写空数组会把开场账本注入关掉。
- 宿主实测：真实 bash 调用被拦，报错带 `[guardrails]` 前缀，钩子遥测记 `outcome=deny`；
  对照组与反向用例（`pnpm install`、`npm installation`、非 bash 工具的同字符串）正常放行。
- **漏拦已修**：首版 pattern 只写 `npm`，Windows 上 `npm.cmd install` 真的执行了 npm；
  补上 `(\.cmd|\.ps1)?` 后复测被拦。
- 用户拍板：`npm ci` 不纳入 deny（本仓无 lockfile，该命令实际跑不起来）。
- 证据：`node scripts/test-hooks.mjs`（2026-12-06）全绿；已装插件副本与仓库源码逐文件 SHA256 一致，
  故这次宿主实测可代表当前源码。
