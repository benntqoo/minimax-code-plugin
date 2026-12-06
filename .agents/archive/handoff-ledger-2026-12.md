# HANDOFF 账本冷层（已完成项投影）

追加型，一行一条。活表 `.agents/HANDOFF.md` 只放未完成项；
一项完成 = 追加到这里 + 从活表删除（活表里不留 `~~` 死行，可复查性由 git 与本文件兜底）。

| 完成日期 | 事项 | 证据 | 提交号 |
|---|---|---|---|
| 2026-12-06 | 宿主实测 project-guardrails 的 PreToolUse deny | 真实 bash 调用被拦且报错带 `[guardrails]` 前缀；钩子遥测记 `outcome=deny`；`node scripts/test-hooks.mjs`（2026-12-06）全绿 | a379436 |
| 2026-12-06 | 宿主实测 project-guardrails 的 SessionStart 注入 | 新会话开场真的注入 `[entrypoints]` 账本索引 + 体量摘要（`session-entrypoints.mjs`），注入里的行号范围/项数/体量与改动前的本文件逐项吻合；`[guardrails]` 未出现属预期（本仓无 `context[]`），即 `session-rules.mjs` 这条 SessionStart 仍未在宿主验过 | — |
| 2026-12-06 | 重装后核对已装态契约 | `node scripts/contract-check.mjs "<DataDir>\plugins"` 372 项 0 项不符（重装前的 exampleQueries 4 条已修成 3 条） | — |
| 2026-12-06 | 宿主实测 skill-forge 的 Stop 钩子 | 新会话跑 8+ 步只读核对任务，收尾命中三类信号 → 宿主遥测 `outcome=block`；因 block 继续的那一轮记 `pass reason=stop_hook_active`（无震荡）；`nudge-state.json` 记该 session 1 次（节流生效）；agent 选 B「本轮无需沉淀」并说明理由与已有 skill 归属，未写文件。首次尝试被闸 3 `already_writing_skill` 静默放行（已入活表） | 待提交 |
| 2026-12-06 | 宿主复测 skill-forge 闸 3 收紧（提到技能路径但未写入） | 重装后派新会话跑只读核对：第 1 轮遥测 `pass reason=no_signal`（不再记 `already_writing_skill`，直调诊断逐处确认技能路径 ±60 字符窗口内无写入动词）；第 2 轮 `outcome=block` → `pass reason=stop_hook_active`（无连跑），`nudge-state.json` 记该 session 1 次，agent 选 B「本轮无需沉淀」未写文件 | aa1f33a |
| 2026-12-06 | 图标换自绘 + 三包升 1.1.1 后重装 | 6 张自绘 512×512 PNG 已入库、三个清单 `version` 1.1.0 → 1.1.1；`node scripts/validate.mjs` 与 `node scripts/contract-check.mjs` 全绿；已装副本与源码逐文件 SHA256 一致（0 不符 / 0 缺失 / 0 残留） | aa1f33a |
| 2026-12-06 | 扫其它仓库的 guardrails.json 有无跨字段正则 | `D:\Code` + `D:\文档` 递归 `-Force` 搜索：真实配置只有本仓 1 份（单条规则、只匹配 `command` 单字段、无锚点、无 JSON 结构），其余全是 `.tmp/hooktests` 夹具与上游 `.workbuddy/tmp` 夹具；上游 `zcode-plugin` 的 `guard.mjs` 本身已是逐字段匹配 | 待提交 |
| 2026-12-06 | 停用临时注册的 `codegraph` MCP 服务器（配置保留，未删除） | `mcp_server_update` 置 `enabled=false` 后 `mcp_server_get` 读回确认；注册项与 stdio 参数原样保留，可随时再启用 | ed3096b |
| 2026-12-06 | `entrypoints.mjs:17` 注释版本号改成与实际一致 | 注释里的 `v1.1.1` 实为**上游 zcode-plugin** 引入零配置行为的版本（上游同文件同一行写法相同，上游包现已 1.1.15），本包 1.1.1 只是数字巧合；改成「上游 zcode-plugin v1.1.1 起」。包内容变了 → `project-guardrails` version 1.1.1 → 1.1.2（行为不变，仅注释）；三件套全绿（数字以实跑为准）。已装副本经用户重装后**已核验一致**：1.1.2、与源码逐文件 SHA256 比对 0 处不一致（0 处仅一侧存在），新会话 `mvs_540875a28c1a4bf39ff7e18ec5ee6331` 复核开场仍注入 `[entrypoints]` 账本索引 | 4fd8639 |
| 2026-12-06 | 判定 `mcpServers: []` 是否清空子会话的 MCP 服务器列表 | 三臂实验（`review-agents:standards-reviewer` 带 `mcpServers: []` ／ 内置 `explore` ／ 临时自定义 Agent 全继承，测完已删）；父会话基线真实调用 `mcp__codegraph__codegraph_explore` 成功；带 `[]` 的那一臂工具列表无任何 `mcp__codegraph__*`，真调一次宿主报 `Unknown tool_name`；两个不写 `mcpServers` 的对照臂都拿到了该工具 → **已判定生效**。残留：缺「显式 `tools` + 不写 `mcpServers`」一臂，两字段作用未纯经验分离。附带口径更正：`tool_search` 不索引 MCP 服务器工具，早期「按需目录全 total=0」不是屏蔽证据 | 9aaa4fb |
| 2026-12-06 | 决定并落实 `review-agents` 的 400 字输出上限（0.2.0 → 0.3.0 两次收紧后复测守住） | 0.1.0 首测两条轴都超限 → 0.2.0 收成硬约束（400 字 / 最多 5 条 / 不贴代码块 / 每条一行）→ 0.3.0 把「不写过程说明」并进第三条硬约束。新会话派发、`session_get` + `session_messages(include_tool_outputs: true)` 核验：模型 M4 + effort high、工具只有 read/grep/glob/bash；两条最终回复 254 字（Standards 3 条）与 166 字（Spec 1 条）、0 个代码块标记、无过程说明段。已装副本核实为 0.3.0。证据强度：每轴 1 次、diff 42 行，Spec 那次提示词重述了上限 | 1fcd98b |
| 2026-12-06 | 清理临时探针包 `zz-probe`（四处全清） | 本仓 `plugins/zz-probe/` 已删（`git status` 干净）；用户在 Settings 卸载，`<DataDir>/plugins/zz-probe/` 已不存在；用户手工删掉 `<DataDir>/v2/plugin-data/hooks/zz-probe/` 遥测目录（36 行 `probe-telemetry.jsonl`）并确认不存在。删包后 `node scripts/validate.mjs` 三包全通过、`node scripts/contract-check.mjs` 372 项 0 不符 | 809755f |
| 2026-12-06 | 更正 `review-agents` README 的 `mcpServers` 口径并升 0.3.1 | README 的 `mcpServers` 行删掉「至今未能判定 / 不要当成已封死 MCP」，换成第8段三臂实验的结论并保留三条限制（去不掉宿主恒定追加的 `tool_search` / `mcp_invoke`、该臂同时带显式 `tools` 白名单、只验过 1 个服务器 1 轮）；「已知限制」与「版本」段同步；`version` 0.3.0 → 0.3.1。两份 agent 定义未改（原账本行写「README 与两份定义里」偏宽，实查定义里没有那段话）。三件套全绿（数字以实跑为准）。已装副本已更新并核验：`plugin.json` 0.3.1、与源码逐文件 SHA256 比对 0 处不一致、对已装目录跑 `contract-check` 全绿、宿主 `plugin_list` 显示 `review-agents` 0.3.1 enabled | 975294d |
