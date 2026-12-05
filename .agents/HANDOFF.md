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
| 🟡 | `entrypoints.mjs:17` 注释里的 `v1.1.1` | 该注释指上游 ZCode 的版本；本包刚升到 1.1.1 后数字巧合，读者会误判成同一回事。改注释（写成「上游 v1.1.1」）还是保持现状，待裁定。 |
| 🟡 | 跟踪社区 PR #90 / #91 / #92 的 CI | 三个 PR 仍 OPEN（2026-12-06 重推到 1.1.0）：#90 skill-forge、#91 memory-loop、#92 project-guardrails。等上游 CI 跑完看维护者意见。源仓已到 1.1.1（图标），社区副本不带图标，是否重推待定。 |
| ⏳ | 钩子运行时行为的完整实测 | 11 个事件里已在宿主验过 `SessionStart`（memory-loop 记忆注入、project-guardrails `[entrypoints]` 账本索引）、`PreToolUse`（deny）、`Stop`（skill-forge block + 一次性节流），其余待实测；`session-rules.mjs` 这条 SessionStart 仍未验过。 |

## 2026-12-06（第3段）闸 3 收紧与自绘图标已提交 — aa1f33a

- 提交 `aa1f33a`（`master`，**未推送**）：闸 3 收紧、`test-hooks.mjs` 两条断言、三包自绘图标与
  `version` 1.1.1、账本与 `mcode-plugin-dev` 技能口径，共 14 个文件。上一段「未做：源码仍未提交」已了结。
- 活表对账：「图标换自绘 + 三包升 1.1.1 后重装」已重装且已提交，按投影规则移出活表、记入冷层；活表剩 3 项。
- 冷层里仍标「待提交」的两行（Stop 钩子宿主实测、跨仓 `guardrails.json` 扫描）是上一段留下的宿主侧验证记录，
  归属哪个提交无法从 git 确证，未改。

## 2026-12-06（第2段）闸 3 宿主复测通过 — 提到技能路径不再静默放行

### 做了什么

- 触发：用户已跑 `scripts/install.ps1`（三包已装副本与源码逐文件 SHA256 一致，版本 1.1.1），
  按上一段活表的触发线派新会话复测。
- 第 1 轮（新会话 `mvs_631b0420ecf14500ac3ae8963e0be23e`）：只读核对任务，收尾报告里出现多处技能路径、
  ±60 字符窗口内无写入动词 → 钩子**不再**记 `already_writing_skill`（旧版会），遥测记 `pass reason=no_signal`。
  用已装钩子直调同一份消息复核，逐处确认窗口内无写入动词、三道信号闸只差 `DONE_RE`。
  没走到 block 的原因是**测试提示词**：我要求的完成词是「核对完成」，而 `DONE_RE` 只认「已完成 / 跑通 / 修复」一类。
- 第 2 轮（新会话 `mvs_53b94205823046b18d38ae8bb5d1448f`）：同一任务、要求含「已完成」→
  遥测 `outcome=block`，因 block 继续的那一轮记 `pass reason=stop_hook_active`（无连跑），
  `nudge-state.json` 记该 session 1 次；agent 选 B「本轮无需沉淀」并说明理由，未写任何文件。

### 顺带查清

- 重装后遥测里仍出现过一条 `already_writing_skill`（`mvs_efa8059f8d4e4c98835a83a94f8e029f` 的收尾）。
  用**已装的新钩子**直调同一份消息复核，判定同样是 `already_writing_skill` —— 那份收尾里确实写了
  「已写入 `skills/foo/SKILL.md`」「`skills/foo/SKILL.md` 已写好」，路径窗口内有写入动词，新闸 3 本来就该抑制。
  **不是旧缓存树造成的**，这条不构成闸 3 失效的证据。
- 开场账本投影未受新段影响：直调 `session-entrypoints.mjs`，注入的仍是账本表区间与 4 项待办（新段标题符合
  `ledger.to` 的日期段正则，区间在新段前止）。

### 未做

- 源码仍未提交（图标 + 1.1.1 + 闸 3 收紧 + `test-hooks.mjs` 新断言）。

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

### 补记2：Stop 钩子宿主实测通过；跨仓 guardrails 扫描无风险；图标换自绘

- **Stop 实测通过**：派新会话跑 8+ 步只读核对任务，收尾消息命中「完成动作 + 经验信号 + 具体路径」
  → 宿主遥测 `outcome=block`；因 block 继续的那一轮记 `pass reason=stop_hook_active`（没有连跑）；
  `nudge-state.json` 记该 session 1 次。agent 选 B「本轮无需沉淀」，理由是这轮属纯分析、且
  `.minimax/skills/mcode-plugin-dev` 已覆盖同类内容，未写文件 —— 提醒**被采纳而不是硬写**。
- **第一次尝试为什么没触发**：那次收尾消息里列了读过的 `skills/<name>/SKILL.md` 路径，被闸 3 判成
  `already_writing_skill` 静默放行；直调复现确认去掉路径字样后仍是 `no_signal`（「完成动作」「经验信号」
  两个词也没命中）。闸 3 过宽已入活表。
- **跨仓扫描**：`D:\Code` + `D:\文档` 递归 `-Force` 找 `guardrails.json`，真实配置只有本仓 1 份
  （单条规则、只匹配 `command` 单字段、无锚点、无 JSON 结构），其余全是 `.tmp/hooktests` 夹具与上游
  `.workbuddy/tmp` 夹具；上游 `zcode-plugin` 的 `guard.mjs` 本身已是逐字段匹配。
  结论：**没有跨字段正则会因逐字段匹配而静默失效**。
- **图标**：三个包的 `icon.png` / `icon-dark.png` 换成自绘 512×512 PNG（生成器 `.tmp/gen-icons.mjs`，
  纯 `node:zlib` 手写 PNG，不入库），清单 `version` 1.1.0 → 1.1.1；`node scripts/validate.mjs` 三包通过、
  `node scripts/contract-check.mjs` 372 项 0 不符。未提交、未重装。
- **口径更正**：本文件上一段写的「21 项直调断言」已过期，源码里是 26 个用例。
- **顺带发现**（由派出的会话报回，未改）：`entrypoints.mjs:17` 注释写 `v1.1.1`，指的是上游版本。

### 补记3：闸 3 收紧为「路径附近须有写入动词」

- **改了什么**：`plugins/skill-forge/hooks/stop-skill-nudge.mjs` 的闸 3 从「消息里出现过技能路径」改成
  「技能路径 ±60 字符窗口内出现写入动词」（`isAlreadyWritingSkill`）。动词表刻意不放裸的
  「更新」「改」「沉淀」，避免「需要更新」「本轮无需沉淀」误伤；方向是宁可漏判多推一轮，
  也不错判成在沉淀而静默放行（漏判由 `stop_hook_active` 那道闸兜住，不会连跑）。
- **为什么**：补记2 的第一次实测就是被旧闸 3 挡掉的 —— 收尾报告里列了读过的技能路径。
- **验证**：`scripts/test-hooks.mjs` 补了两条断言（两条消息只在写入动词上不同，所以放行能归因到闸 3
  而不是 `no_signal`；放行那条开遥测断言 `reason`）。三件套实跑全绿
  （`node scripts/test-hooks.mjs` / `validate.mjs` / `contract-check.mjs`，2026-12-06）。
  另用旧探针复验：同一份收尾消息从 `already_writing_skill` 变成 `no_signal` —— 闸 3 不再因「提到」而抑制。
- **未做**：未提交、未重装、宿主未复测（见活表）。
