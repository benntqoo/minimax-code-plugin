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
| 🟡 | 社区 PR #90 / #91 / #92 挂着等上游处理（已定夺：不重推 1.1.1、不换渠道） | 三个 PR 仍 OPEN（2026-12-06 重推到 1.1.0）：#90 skill-forge、#91 memory-loop、#92 project-guardrails。等上游 CI 跑完看维护者意见。源仓已到 1.1.1（图标），社区副本不带图标，是否重推待定。**2026-12-07 复查（`gh pr view`，与上一轮逐项相同，约 26 小时无变化）**：三个都是 `OPEN` + `MERGEABLE`、`isDraft: false`、`mergeStateStatus: UNSTABLE`、`reviewDecision` 为空；`Proof` 检查仍是 2026-12-05 的 `SKIPPED`（#90 15:58:33Z / #91 16:05:20Z / #92 15:58:37Z）；0 评论、0 评审；`updatedAt` 仍停在 2026-12-05T16:02:04Z / 16:05:18Z / 16:02:11Z。**2026-12-07 15:45 二次复查（`gh pr view` / `gh pr list` / `gh api commits`）**：三个 PR 的 state / mergeable / mergeStateStatus / reviewDecision / 评论数 / 评审数 / `Proof` 检查（仍 `SKIPPED`，completedAt 还是 2026-12-05T15:58:33Z / 16:05:20Z / 15:58:37Z，即**从未真正跑过**）/ `updatedAt` 全部与上一轮逐项相同（距上一轮 13.4 小时、距 `updatedAt` 39.7 小时无变化）。**口径更正（本轮新查）**：卡住的不是我们三个 PR 的 CI —— 上游默认分支 HEAD 仍是 2026-11-11T01:07:50Z 的 `321488d`（#72 合并），距今 26.3 天**没有任何提交或合并**；最近更新的 15 个 PR（#90–#104）全部 `OPEN` 且 `mergedAt` 为 null，最近 8 个已合并 PR 里最晚的合并时间是 2026-11-11T01:07Z。所以「等上游 CI 跑完看维护者意见」应改成「上游近 26 天没有处理任何 PR，整条队列未动」；是否重推 1.1.1（图标）、是否换分发渠道，待用户定夺。**2026-12-07 定夺（详见第16段）**：**不重推 1.1.1、不换渠道**。图标在社区两种布局里都没有声明位（portable 根清单白名单无 `icon` 且未知字段即 fail；v0.4.0+ 清单字段表也没有 `icon` / `darkIcon`），fork 三个分支里也**没有任何图标文件**；官方投稿不受理 `hooks`、禁止 `darkIcon`、只收 App / MCP / Skill（`agents` 未提及属推断）→ 四个包都不适合；社区仓是唯一能带 hooks 的公开渠道，但明确不支持 custom Agents → `review-agents` 无任何可行公开渠道；当前唯一实际可用的公开分发是**源仓直装**（`README.md:41-47` 已有 `install.ps1` 指引，hooks + agents + 图标全保留）。**新发现（推翻「只差图标」这个前提）**：社区副本与源码有 13 个钩子文件不一致（15 个可逐字节比对的文件里只有 memory-loop `lib/store.mjs` 与 pg `lib/guard.mjs` 一致）；已展开的两处里，三包共用的 `io.mjs` 是**行为差异**（缺放行原因与插件名三级取名，社区副本早于 `1d08789`），pg `entrypoints.mjs` 只是 1.1.2 的一行注释，其余 11 个未展开。复查改**触发式**：上游默认分支有新提交、或任一 PR 出现评论 / 评审 / 状态变化时再查，届时按 `community-pr-sync` 全量同步一次；在此之前不再定时轮询。 |

## 2026-12-07（第16段）分发定夺：社区副本不重推 1.1.1、不换渠道；社区副本与源码有 13 个钩子文件不一致

- 触发：上游停摆（默认分支 26.3 天零提交零合并，见活表 2026-12-07 15:45 补记），用户要求定夺
  「社区副本是否重推 1.1.1（图标）或换分发渠道」并据此更新待办。
- **定夺一：不重推 1.1.1（图标）到社区 PR。**
  - 图标在社区两种布局里都**没有声明位**：portable 根 `plugin.json` 的字段白名单是
    `$schema` / `name` / `version` / `description` / `author` / `homepage` / `repository` / `license` /
    `keywords` / `extensions`，**未知字段直接 fail**（上游 `scripts/lib/validation.mjs:16-27` 与 `:50-52`）；
    v0.4.0+ 清单的字段表只到 `name` / `version` / `description` / `author` / `license` / `homepage` /
    `repository` / `keywords` / `skills` / `mcpServers` / `hooks`，**没有 `icon` / `darkIcon`**
    （上游 `proposals/hooks-v0.4-spec.md:60-72`；整份 16324 字符里搜不到 `icon`）。
  - 上游校验器**不读** `.claude-plugin/plugin.json`（`CLIENT_EXTENSION_NAMESPACES` 只有
    `io.minimax.mcode`，`validation.mjs:164` 与 `:292-307`）→ 它是否收 `icon` 无证据。
    口径只能是「没有声明位、无证据会被加载」，**不能说「会被拒」**（被拒只在根清单上验过）。
  - 社区副本不收 `.minimax-plugin/`（图标声明在那里，见 `community-pr-sync`）；实测 fork
    `benntqoo/MiniMax-Code-Plugins` 的 `add-memory-loop` / `add-skill-forge` / `add-project-guardrails`
    三个分支，`plugins/benntqoo/<name>/` 下**没有任何图标文件**。
  - 上游文档允许带额外资产，但要求文档不得暗示宿主会加载不受支持的组件
    （`docs/plugin-compatibility.md`）→ 图标文件即使带过去也不作为插件图标生效。
- **定夺二：不换分发渠道。**
  - 官方市场投稿（表单）：不受理 `hooks` 字段与 Hook JSON、扩展也不受理、`darkIcon` 禁止声明、
    只受理 App / MCP / Skill —— 公开文档原文核验（<https://agent.minimax.cn/docs/code/agents/plugin-submission.md>：
    「当前投稿范围（2026-09-08 核验）：本表单受理 App、MCP、Skill Plugin」「当前第三方表单尚不受理 Hook，
    请勿提交 `hooks` 字段或 Hook JSON 文件」「当前生产发布仅接受默认 `icon`，请勿声明 `darkIcon`」）。
    能力表只有 Skill / MCP / App 三行、manifest 字段表也没有 `agents` → `agents` 不在受理范围仍属**推断**
    （本仓 `.minimax/skills/mcode-plugin-dev/SKILL.md:101-105` 的记录与之一致）→ 四个包都不适合；
    把钩子插件砍成 Skill-only 提交是另一个产品，不算换渠道。
  - 社区仓：唯一能带 hooks 的公开渠道（hooks 不是 portable 1.0 能力，但 mcode 0.4.0+ 内联受理、
    0.3.x 走 `io.minimax.mcode/hooks/hooks.json`，`docs/plugin-compatibility.md`）；但同一文档写明
    **custom Agents and Commands 不是两种运行时的公开能力** → `review-agents`（agents-only 包）
    走社区仓也带不了 subagent，**它没有任何可行的公开渠道**。这一条只限社区渠道：本机宿主支持插件
    subagent（`local-plugin-agents.md`），本地安装不受影响。
  - 源仓直装：`README.md:41-47` 已有安装段（`powershell -ExecutionPolicy Bypass -File scripts\install.ps1`，
    默认装到 `<DataDir>/plugins/<name>/`），hooks + agents + `icon` / `darkIcon` 全保留 → 这是当前
    **唯一实际可用**的公开分发方式；README 已具备指引，本轮不改 README。
- **新发现（推翻「社区副本只差图标」这个前提）：社区副本与源码有 13 个钩子文件不一致。**
  - 逐文件比对 fork 三个分支与本仓 HEAD（blob sha / 归一化后 SHA256）：15 个可逐字节比对的文件
    （`hooks/lib/*.mjs`，以及把 `from "../lib/` 归一化成 `from "./lib/` 之后的入口脚本）里，
    **只有 2 个一致**（memory-loop `lib/store.mjs`、project-guardrails `lib/guard.mjs`），**13 个不一致**。
  - 三包共用的 `lib/io.mjs`（社区副本三个分支是同一份）差 47 增 9 删：缺 `emitPass(reason)` 的放行原因、
    `emitContext` / `emitBlockStop` 的空值 reason，以及 `telemetryPluginName` 的三级取名
    （`PLUGIN_DATA` 目录名 → 清单 `name` → 路径上溯）。旧实现只有第三级，真实运行时取到的是
    `plugin-hook-cache/sha256-tree-v1-<hash>` 目录名 —— 即社区副本的遥测 `plugin` 字段仍是哈希。
    标记串核验（`pluginDataDirName` / `manifestPluginName` / `emitPass(reason)` / `empty_context` /
    `empty_block_reason`）：`3de4d06` 与社区副本各 0 命中，`1d08789` 与 HEAD 各 7 命中
    → 社区副本的 `io.mjs` 早于 `1d08789`（12-06 01:58，「统一项目根与遥测」）。
  - 另一处已展开的是 project-guardrails `lib/entrypoints.mjs`：差异只有 1 行，正是 1.1.2 的注释修正
    （`v1.1.1` → `上游 zcode-plugin v1.1.1 起`）—— 纯注释，无行为差异。
  - 版本：社区副本的根 `plugin.json` 与 `.claude-plugin/plugin.json` 都是 **1.1.0**；源码
    `.minimax-plugin/plugin.json` 是 memory-loop 1.1.1 / skill-forge 1.1.1 / project-guardrails 1.1.2
    （1.1.2 是 `entrypoints.mjs:17` 的注释修正）。
  - 边界：入口脚本只归一化了 `../lib/` 前缀；13 个不一致文件里只逐行展开了 2 个（`io.mjs` 是行为差异、
    pg `entrypoints.mjs` 是纯注释），其余 11 个只到哈希层面；
    社区副本的 README / SKILL.md 是英文重写版，本轮未比对；1.1.0 的同步过程与三个 PR 正文未复核。
- **为什么不趁现在同步**：上游 26.3 天没有处理任何 PR，重推只刷新 `updatedAt`；而按 `community-pr-sync`
  同步三个分支是全量重做（脚本搬运 + 英文 SKILL.md / README + 两套 hooks 文档 + 两个清单升版 +
  三个 PR 正文改写），成本不小，却仍只是把内容更新到一个没人处理的队列里。
- **后续触发条件**：上游恢复处理（默认分支出现新提交，或任一 PR 出现评论 / 评审 / 状态变化）时，
  再按 `community-pr-sync` 全量同步一次；在此之前不再定时轮询。
- 本段只改 `.agents/HANDOFF.md`（不是包内容）：四个包的 `version` 不用升，不用重装；未提交、未推送。

## 2026-12-07（第15段）钩子实测剩余两项按契约判定结账

- 触发：活表「钩子运行时行为的完整实测」只剩两项（`clear` 这个 `source`、定义层钉坏模型的包整包不可见的原因），
  用户要求按契约判定结账、整行移入冷层。
- **项一 `clear`：行为面已闭合，只剩「宿主何时报 `clear`」这个事实未验。**
  - 契约只保证 `clear` 是 `SessionStart` 输入 `source` 的合法取值之一（`local-plugin-hooks.md:68`），
    **没有规定它由哪个操作产生**；同文件 `:88-90` 把 `/clear` 写在 `SessionEnd` 的触发场景里（TUI），
    并没有说 `SessionStart` 的 `source=clear` 也来自 TUI —— 第13段那句「`clear` 只能由 TUI 产生」不能当契约依据
    （与第14段已推翻的 `resume` 同类）。
  - 行为面：本仓 4 个 SessionStart handler 的 matcher 都含 `clear`（memory-loop `hooks.json:5`、
    pg `hooks.json:5` 与 `:16`、skill-forge `hooks.json:5`），matcher 是 `|` 分隔的精确值
    （`local-plugin-hooks.md:57-59`），所以 `clear` 会命中；四个脚本**都不读 `source`**
    （全仓 `plugins/**/hooks/**` 搜 `source` 只有 `entrypoints.mjs:25-27` 的注释与无关的
    `source: "convention"` / `"config"` 字段）→ `clear` 与已验的 `startup` / `resume` / `compact`
    走同一段代码，行为差异为零。
  - 未验的只剩「宿主在什么操作下报 `source=clear`」本身；本机无 TUI（第13段核查），不再追。
    `fork` 同样未观测到（第14段）。
- **项二 定义层钉坏模型：整包被拒是契约已有的机制，但「模型 id 不存在」这个触发条件只算推断。**
  - 契约有整包被拒的机制：`local-plugin-agents.md:32-33`（声明的文件缺失 / 越界 / 超 1 MiB /
    frontmatter 非法 / 字段类型非法 → rejects the whole package），实测的「整包不可见」与该形态一致。
  - 但契约列的拒绝原因里没有「模型 id 不存在」：`:62` 只要求 `model` 是 `provider/model`；
    `:75-77` 描述的是运行期行为（模型不可用 → 任务以 `MODEL_SELECTION_INVALID` 失败、不回退父模型），
    而本机实测两条都与它不同 —— 派发层静默落父模型不报错（第14段），定义层是加载期整包不可见
    且宿主不给任何诊断（设置界面 / `install.ps1` / 应用运行日志 / Electron 主日志 /
    `observability-outbox.jsonl` 全无条目）。
  - 归因依据只有两组对照：第4段第二轮（钉 `minimax/MiniMax-M4` 的包正常加载、模型被尊重）与本仓
    `review-agents`（两个 subagent 都钉 `model: minimax/MiniMax-M4` + `effort: high`，正常加载）；
    未做同轮对照（把 `model` 改成有效值或删掉再重装一次即可判定）。诊断路径已走完，不再追原因。
  - 对本仓的操作口径：定义层只钉本机确实可用的模型（现状已满足），不把
    「整包不可见 = 模型 id 不存在」写成已证事实。
- 本段只改 `.agents/HANDOFF.md` 与冷层（不是包内容）：四个包的 `version` 不用升，不用重装。

## 2026-12-07（第14段）探针包 0.4.0 实测：分叉报 `resume`、MCP 四臂判定、坏模型不报错静默落父模型

- 触发：用户要求做临时探针包（升版）区分 fork/startup 并验第4段那几项，用户跑 `scripts/install.ps1` 后由本会话实测。
- 探针（**未提交**，实测完撤）：`plugins/zz-probe` 0.4.0 —— 4 个钩子（`SessionStart` / `SessionEnd` / `SubagentStart` / `SubagentStop`，
  **都不写 matcher**、零 stdout、只往 `PLUGIN_DATA/probe.jsonl` 追加 `source` / `reason` / `session_id` / `agent_type` / `model` 等）
  + 自带 stdio MCP 服务器 `zz-probe-server`（只提供 `zz_probe_ping`）+ 4 个 subagent（`zz-mcp-inherit` / `zz-mcp-none` /
  `zz-mcp-allow` / `zz-mcp-narrow`）；`plugins/zz-probe-badmodel` 0.1.0 —— 两个 frontmatter 钉不存在模型的 subagent，
  单独成包以隔离「整包被拒」。四个正式包一个字节没动，`version` 不用升。
- **`source` 区分（推翻第13段）**：`session_create` 新建会话 → `source=startup`；`session_fork` 分叉 + 首条消息 → **`source=resume`**（不是 `fork`）；
  本会话在插件激活后也是 `startup`。分叉与新建都**没有**触发 `SessionEnd`。
  → 第13段「`resume` / `clear` 只能由 TUI 产生、本机触发不了」不成立：`resume` 在 Desktop 由分叉触发，已实测。
  `fork` 这个取值本轮没观测到，`clear` 仍未验。
  → 对本仓：pg 与 memory-loop 的 matcher 含 `resume`，分叉后会重新注入；skill-forge 的 matcher 只有 `compact|clear`，分叉后**不**重新注入。
- **插件自带 MCP 工具在子会话：可见且可直调**（4 个探针 + 应用日志 `agent_tool_selector_summary` 的
  `mcp_total` / `mcp_kept` / `mcp_blocked_by_server_selector`）：
  - 不写 `mcpServers`（继承）：2 / 2 / 0 → 直调 `mcp__zz-probe-server__zz_probe_ping` 返回 `zz-probe-pong`
    （已用 `session_messages(include_tool_outputs)` 核真实调用，返回里带 `"server":"zz-probe-server"`、`"plugin":"zz-probe"`）。
    四个子会话都用 `session_messages(include_tool_outputs)` 核过真实调用记录（两次 `tool_search` 0 命中，加一次直调或一次失败的 `mcp_invoke`）。
  - `mcpServers: []`：2 / 0 / **2** → 工具表里没有 `mcp__*`，`mcp_invoke` 报 `Unknown tool_name`。
    **第4段「`mcpServers: []` 是否清空 MCP —— 本机无法判定」现在判定为：确实清空。**
  - `mcpServers: [zz-probe-server]`：2 / 1 / 1 → 真白名单，只留一个。
  - `tools: [read]`（最窄）：2 / 2 / 0，`mcp_blocked_by_tools_allowlist: 0`、`tools_allowlist_scope: "native"`
    → **`tools` 白名单不限制 MCP**。能封住 MCP 的是 `mcpServers: []`（上一条 `mcp_kept: 0`）；只写 `tools` 时
    `tool_search` / `mcp_invoke` 两个宿主工具仍在、而且仍有可调用目标 —— 第4段「只读角色封不死 MCP」只在**不写 `mcpServers`** 时成立。
  - 子会话 `tool_search` 目录仍全空（8 次查询 0 命中），但工具表里直接有 `mcp__*` —— 「按需目录为空」与「MCP 不可用」是两回事。
  - 顺带（用户本轮选择不专门测 profile 那一臂，结果自带）：`mcp_server_list` 显示当前 profile 只有 `codegraph` 一个服务器且
    `enabled: true`（2026-12-06 为同一轮验证临时注册的）；继承 / 最窄两个子会话的工具表里有 `mcp__codegraph__codegraph_explore`，
    选择器日志 `mcp_kept: 2` → **profile 的 ready 服务器在子会话可见**。
  - 对本仓的直接影响（已实测，不是推断）：派了一次 `review-agents:spec-reviewer`，它的选择器日志是 `tools_allowlist_size: 4` /
    `tools_allowlist_scope: "native"` / `mcp_total: 2` / `mcp_kept: 0` / `mcp_blocked_by_server_selector: 2`
    → 两个 reviewer 写了 `mcpServers: []`，所以它们的子会话**没有任何 MCP 工具**（含 codegraph 与插件自带服务器）。
- **模型不可用：不报 `MODEL_SELECTION_INVALID`**
  - 派发层 `model: "minimax/zz-no-such-model"`（provider 合法、型号不存在）→ **不报错、任务正常跑完**；应用日志
    `Subagent model rule decision`：`task_model` 是该值、`decision: "kept"`、`reason: "task_specified_model"`，但
    `final_model: "minimax/MiniMax-M4"`，子会话 `session_get` 的 `effective_model` 同为 M4
    → **静默落到父模型**（不是子会话默认的 M3.1-Flash）。
  - 派发层传**有效**模型 `minimax/MiniMax-M3.1-Flash` → 工具层拒绝：「requires an explicit thinking effort: default, low, medium, high, xhigh, max」。
  - 派发层传**无 provider** 的 `zz-no-such-model` → 工具层拒绝：「must use provider/model syntax」。
  - 定义层（frontmatter 钉坏模型）：`zz-probe-badmodel` **整包不可见** —— `plugin_list` 里没有、两个 subagent 不可派发
    （`Unknown agent: zz-probe-badmodel:zz-badmodel`）、本会话的插件 subagent 清单里也没有。**宿主不给任何诊断**：
    用户在「设置 → 插件 → 本地」看不到异常信息，重跑 `install.ps1` 无报错，应用运行日志 / Electron 主日志 /
    `observability-outbox.jsonl` 里都没有它的条目。
    **归因只能算推断**：与第4段第二轮（frontmatter 钉 `minimax/MiniMax-M4` 的包正常加载、模型被尊重）以及本仓 `review-agents`
    （两个 subagent 都钉 `model: minimax/MiniMax-M4` + `effort: high`，正常加载）对照，唯一差异是模型 id 不存在；
    未做同轮对照 —— 把那两个 agent 的 `model` 改成有效值或删掉再重装一次即可判定。
- 顺带两条口径：
  - 第4段「派生子会话不继承父会话模型」不是契约不符，而是宿主有一条 subagent 模型规则（`config_version: 2026-12-03-m4-to-m31f`、
    `matched_rule_id: m4-subagent-to-m31f`）把 M4 父会话的子会话替换成 `minimax/MiniMax-M3.1-Flash`；显式指定模型时 `decision: "kept"`。
  - `SubagentStart` 载荷里的 `model` 是**父**模型，`SubagentStop` 里的 `model` 才是子会话实际模型 —— 别拿 Start 的 `model` 当子会话模型。
- 预检（安装前实跑）：`validate.mjs` 六个包全过；`contract-check.mjs` 源码态 639 项 0 不符（含两个探针包，撤掉后应回到 445）；
  `test-hooks.mjs` 28/28；探针钩子直调 5 种载荷 stdout 长度 0 / exit 0 / 落盘字段正确；MCP 服务器冒烟
  （`initialize` / `tools/list` / `tools/call` / 未知工具 `-32602` / `resources/list`）全对。
- 现场：源码 `plugins/zz-probe*` 与已装副本都还在盘上，8 个探针会话（分叉、新建、6 个子会话 —— 其中 1 个是正式包
  `review-agents:spec-reviewer`）未归档 —— 待撤。

### 补记：源码探针已撤、8 个会话已归档；**已装副本删不掉，要用户自己删**

- 源码 `plugins/zz-probe` 与 `plugins/zz-probe-badmodel` 已走回收站（`mavis-trash`，可恢复）。
- 8 个探针会话已归档（`session_update` 置 `archived: true`，逐个读回 `archived: true` / `success: true`）：
  `mvs_7f51c662507b421b80f11de86539ff80`（probe-fork-source）、`mvs_20a3018be5704862a220eaeafcc74bb9`（probe-new-source）、
  `mvs_2d1d1fb0defd49f58b17f2ecb3b1244b`（zz-mcp-inherit）、`mvs_cc951f0a77664655879a8333afacdcfb`（zz-mcp-none）、
  `mvs_e50645d2ab854895ba81f81a7b56c513`（zz-mcp-allow）、`mvs_4991138cb5c9448980213a8d354c82b0`（zz-mcp-narrow）、
  `mvs_db0938abc1ea4dc2a5bd4a89fa2fd36a`（派发层坏模型）、`mvs_7391f730085540cf8be67c079478b1db`（review-agents:spec-reviewer 核验）。
- **已装副本没能删掉**：`plugin_uninstall` 与 `plugin_set_enabled` 都返回 `INTERNAL: Plugin System Cloud request was rejected`；
  `rm --` 对工作区外的目标被回收站拒绝（`Windows trash execution rejected a target outside the workspace`）。
  → 要用户在自己终端删 `<DataDir>/plugins/zz-probe` 与 `<DataDir>/plugins/zz-probe-badmodel`，
  或在「设置 → 插件 → 本地」里卸载 `zz-probe`（`zz-probe-badmodel` 界面里看不到，只能手删）。
- 未删时的后果：已装目录的 `contract-check` 仍是 639 项（源码态已回到 445）；`zz-probe` 的 4 个钩子与自带 MCP 服务器
  在**新会话**里仍会跑、`probe.jsonl` 继续增长；`zz-probe-badmodel` 不可见、无影响。
- `v2/plugin-data/hooks/zz-probe/probe.jsonl` 是本轮证据文件，**保留未删**。
- 三件套实跑（撤源码探针之后）：`validate.mjs` 四个包全过；`contract-check.mjs` 源码态回到 445 项 0 不符、
  已装态 639 项 0 不符（含两个探针副本）；`test-hooks.mjs` 28/28。

### 补记2：已装探针副本已由用户删除

- 用户在自己终端删掉了 `<DataDir>/plugins/zz-probe` 与 `<DataDir>/plugins/zz-probe-badmodel`：`Test-Path` 两个都是 `False`，
  已装目录只剩 memory-loop / project-guardrails / review-agents / skill-forge 四个包。
- 已装态 `contract-check` 回到 445 项 0 不符（与源码态一致）。
- 本会话的插件 subagent 清单里 `zz-probe:*` 四个探针已消失，`mcp__zz-probe-server__zz_probe_ping` 也从可用工具里消失 —— 与删除一致。
- `v2/plugin-data/hooks/zz-probe/probe.jsonl` 仍是本轮证据，保留未删。
- 上一条补记里「已装副本删不掉，要用户自己删」与「已装态 639」自此不再成立；原文按本仓惯例不改，以本补记为准。

## 2026-12-06（第13段）`resume` / `clear` 按契约判定不实测，活表该行收窄

- 触发：用户问「resume 与 clear 是什么指令，我只能看到 compact」，随后裁定这两个 source **不实测**、按契约收窄账本。
- 口径（读契约文档，不是实测）：`source` 不是用户输入的指令，而是宿主填进 `SessionStart` 输入的字段，说明这次钩子会话**为什么开始**；
  `matcher` 可以按它过滤。取值 `startup` / `resume` / `clear` / `compact` / `fork`，插件激活也报 `startup`
  （`.builtin-skills/plugin-creator/references/local-plugin-hooks.md:68`）。同文件 :86-90 写明 `SessionEnd` 触发于 TUI 的
  `/new`、`/clear`、`/resume`、`/fork`（离开旧会话时），以及 Desktop 归档、登出、30 分钟空闲；Desktop 侧栏切换本身既不开始也不结束钩子会话。
- **在本会话的 shell 里查不到 TUI**，所以 `clear` / `resume` 在这里触发不了：`Get-Command mcode`、`where.exe mcode`（exit 1）、scoop shims、
  WinGet Links 均无；安装目录 `D:\IDE\MinimaxCode\MiniMax Code` 只有 Electron Desktop（`MiniMax Code.exe` + `app.asar`）；
  全局 npm 包里也没有 mcode。要实测得先装 CLI/TUI。**限制**：这些是在 Agent 的非交互 PowerShell 里查的，用户自己终端的 PATH 可能不同，
  判定前可在自己的终端复核一次 `where.exe mcode`。
- 顺带观察到 **compact 臂**：本会话被压缩后，本轮开场直接收到 `[skill-forge]` / `[memory-loop]` / `[entrypoints]` 三段注入 ——
  这是本会话自己的上下文，不依赖遥测。skill-forge 的 matcher 只有 `compact|clear`（`plugins/skill-forge/hooks/hooks.json:5`），
  它在一次压缩之后触发，所以记为 **compact 臂已观察到**；`compact` 这个取值是由「matcher 只收 compact|clear + 本会话刚被压缩 +
  本机查不到 TUI」推出来的，遥测本身不记 `source`。
  旁证：三个包的遥测在 2026-12-06T16:07:35Z 各有一条 SessionStart —— skill-forge `context`（:35.686）、pg `pass no_context` +
  `context`（:35.692 / :35.694）、memory-loop `context`（:35.693），时间与本轮开场吻合；但遥测**不记 `session_id`**，
  单看这几行不能证明是本会话，只能当旁证。
- 对我们的影响：pg 与 memory-loop 的 matcher 是 `startup|resume|clear|compact|fork`，脚本**刻意不按 source 分流**
  （`plugins/project-guardrails/hooks/lib/entrypoints.mjs:25-27`）；skill-forge 只收 `compact|clear`，
  所以 `clear` 是它唯一没验过的臂，而 `resume` 对三个包都没有行为差异（skill-forge 本来就不收它）。
- 仍未决：`fork` 与 `startup` 分不开（要区分得临时把 `source` 写进遥测 = 改源码 + 用户重装）；第4段另两项仍需临时探针包 + 用户跑 `scripts/install.ps1`。
- 第10段那句「未验：`resume` / `clear` / `compact` 三个 source」按本仓惯例不改，以本段为准。
- 本段只改 `.agents/HANDOFF.md`（不是包内容）：四个包的 `version` 不用升，不用重装。

### 补记：本段「`resume` 只能由 TUI 产生」已被第14段推翻

- 第14段实测：Desktop 的 `session_fork` 分叉 + 首条消息触发 `SessionStart` 时 `source=resume`；新建会话是 `startup`；
  `fork` 未观测到，`clear` 仍未验。原文按本仓惯例不改，以第14段为准。

## 2026-12-06（第12段）review-agents 三条判断题已裁定，包升 0.3.3

- 触发：用户逐条定夺第7段留下的三条判断题。
- 裁定与改动：
  1. README 版本说明抄了单次实测字数 → **删掉具体数字**：0.3.0 条目改成「Standards 守住、Spec 超限」；
     没有补 0.3.0 复测的 254 / 166 —— 那会犯同一个错。
  2. 两份定义的三条硬上限近乎逐字重复（实查差三处：第 1 条括号含「组标题」、第 2 条「最多 5 条」对「最多 5 条发现」、
     第 3 条尾句「规格原文在哪」对「规范来源在哪」）→ **不改**：刻意让两条轴各自自洽，宿主 `agents/<name>.md` 是平铺、没有共享片段的落点。
  3. `spec-reviewer.md`「保留组标题」与第 3 条「只有发现本身」的张力 → **第 3 条显式豁免组标题**（「组标题是输出格式的一部分，不算过程说明」）。
- 包内容变了 → `version` 0.3.2 → 0.3.3，版本段加 0.3.3 条目。三件套实跑全绿（数字以命令输出为准）。
- **证据边界**：0.3.0 复测（见第7段）验的是**旧措辞**，第 3 条改写后没有重测；第7段末尾的边界用例
  （缺 diff 命令 / 缺规格 / 要求它写文件 / 要求它再派子 agent）仍未跑。
- 活表对应行按投影规则结账入冷层。**已重装并核验**（用户在自己终端跑了 `scripts/install.ps1`）：源码与已装 `plugin.json` 均 0.3.3、
  6 个文件逐文件 SHA256 比对 0 处不一致、已装目录 0 个多余文件、对已装目录跑 `contract-check` 全绿、宿主 `plugin_list` 显示
  `review-agents` 0.3.3 enabled、已装 `spec-reviewer.md` 第 3 条已含组标题豁免、已装 README 已无 385 / 458。

## 2026-12-06（第11段）文档里过期的自检计数已同步为实跑值

- 触发：用户要求把文档里过期的自检计数更新为当前实测值。
- 改了什么（只改当前面向读者的两处，历史段落不动）：
  - `README.md` 目录结构与「验证」两处：钩子直调用例「21 项断言」→「28 项断言」。
  - `.minimax/skills/mcode-plugin-dev/SKILL.md` 的实跑基线：`validate 三个包全过` → `四个包全过`（`review-agents` 是后加的第四个包）、
    `contract-check 372 项` → `445 项`、`test-hooks 26/26` → `28/28`；末尾那句「README / HANDOFF 里写的『21 项断言』已过期」也改掉了 ——
    README 已同步，HANDOFF 与冷层里的旧数字是当时记录，按本仓惯例不改。
- 实跑取值（2026-12-06，本轮）：`validate.mjs` 四个包全过；`contract-check.mjs` 源码与已装目录均 445 项 0 不符；`test-hooks.mjs` 28/28。
- 查过但**没改**：`SKILL.md` 的「期望清单固定为三个包」与 `scripts/contract-check.mjs:33` 的注释 —— `EXPECTED` 仍是三个包，
  `review-agents` 靠目录发现（`DISCOVERED`）顺手核对，所以那两处是准确的。
- 活表对应行按投影规则结账入冷层。

### 补记1：根 README 补上 `review-agents`，`SKILL.md` 的「三个包」改四个

- 触发：用户要求把上一轮盘点出的两处过期表述改掉。
- `.minimax/skills/mcode-plugin-dev/SKILL.md` 三处：第 26 行「本仓三个包都写了 `agents: []`」→ 四个包里
  memory-loop / project-guardrails / skill-forge 写 `agents: []`、`review-agents` 写两个 subagent（实查四个清单）；
  第 84 行「确认三个包都在」→「四个包」；第 103 行「本仓三个包只能走这条」→「四个包」。
  第 65 行「期望清单固定为三个包」经查仍准确（`EXPECTED` 三个，`review-agents` 走 `DISCOVERED`），未改。
- 根 `README.md`：插件表补 `review-agents` 一行（Agent-only，钩子列写「无」）。为免自相矛盾，同步改了相邻几处 ——
  开头「三个机制插件」→「三个机制插件与两个代码评审 subagent」、「三个插件各成一个独立包」→「四个」、
  安装后的「确认三个插件都出现」→「四个」、目录树补 `review-agents/`。
- 根 `README.md` 与 `.minimax/skills/` 都不是包内容，四个包的 `version` 不用升，也不用重装。三件套实跑全绿（数字以命令输出为准）。

## 2026-12-06（第10段）钩子运行时实测三连：`session-rules` 注入已验、分叉首回合触发、主 agent 自发派了插件 subagent

- 触发：用户批准开新会话，实测账本「钩子运行时行为的完整实测」这一项。
- **范围纠正**：原行写「11 个事件里…其余待实测」把范围说大了 —— 三个包只注册 3 类事件、5 个 handler：
  SessionStart ×4（memory-loop `recall-memory.mjs`、pg `session-rules.mjs`、pg `session-entrypoints.mjs`，三者 matcher 都是
  `startup|resume|clear|compact|fork`；skill-forge `session-skill-rules.mjs` 的 matcher 是 `compact|clear`）、PreToolUse ×1、Stop ×1。
  真正没验的只有 `session-rules.mjs` 与 SessionStart 的 `resume` / `clear` / `fork` 三个 source。
- **`session-rules.mjs` 宿主实测通过。** 本仓 `.agents/guardrails.json` 没有 `context[]`，它在 `session-rules.mjs:36` 永远
  `pass reason=no_context`，所以在 `.tmp/guardrails-probe/`（gitignored）另建工作区，放一份带两条 `context[]` 的
  `.agents/guardrails.json`（含唯一标记 `PROBE-MARKER-7Q2X`）。先直调预检（`PLUGIN_TELEMETRY=off`，不污染遥测）：
  该目录输出 `[guardrails]` 块、本仓根输出空、该目录下 `session-entrypoints.mjs` 输出空。
  新会话 `mvs_0be1c23de48a46449c599fcaeebb3f90`（workspace = 该目录）：遥测 13:20:30.613Z 新增 `SessionStart / context`（28 → 29），
  紧接 13:20:30.631Z `pass reason=no_entrypoints` —— 该目录下只有 session-rules 会出 context，所以那条只能来自它；
  会话逐字引用了含标记的块；`session_messages(include_tool_outputs)` 核真实工具调用只有 `skill` 与 `mcp_invoke session_send`，
  没有 `read` / `grep` / `glob` / `bash`，所以那段文字来自注入、不是它去读文件读来的。
- **分叉：创建分叉不触发钩子，分叉会话的第一个回合触发 SessionStart。** `session_fork` 出 `mvs_df44a4676b3b4c92ba9c1897eaa9db5b`，
  创建后 SessionStart 行数不变（pg 29 / memory-loop 46）；向它发一条消息起回合后，13:21:18.047Z `pass no_context` +
  13:21:18.055Z `SessionStart / context` + memory-loop 13:21:18.061Z `context`。
  **限制**：遥测只记 `plugin / event / outcome / reason`（`lib/io.mjs:168-176`），不记 `source`，所以这次触发**分不清是 `fork` 还是 `startup`**，
  不能记成「fork 已验」；要区分得临时把 `source` 写进遥测（改源码 + 用户重装）。
  附带：`session_fork` 不接受 `session: "me"`（返回 `INVALID_ARGUMENT: source-not-found`），要传显式 session id。
- **主 agent 自发派插件 subagent：出现了一次，推翻「0 次」。** 新会话 `mvs_5afaa12a393447c8b6f31df022c077c7`（本仓），
  提示词只要求「审一下最近一次提交有没有问题」（写法 / 漏做多做做错 / bug 三问），**没有**出现 review-agents、插件、subagent、派 这类词。
  `session_messages(include_tool_outputs)` 核真实调用：它先自己跑 `git show`、读账本，然后并行两条 `task` ——
  `agent_name: "review-agents:standards-reviewer"` 与 `"review-agents:spec-reviewer"`，两个子会话都跑完并被采纳进结论。
  这与 `plugins/review-agents/README.md:29-30`「三轮十次全是显式点名，主 agent 自发派插件 subagent 一次都没出现」以及本文件第4段同一句相抵。
  **证据强度**：1 次、1 个提示词、1 个仓库 —— 只能当反例，不足以改成「会自发派」。已入活表待裁定（改 README 要升 `version` + 用户重装）。
- 未验：`resume` / `clear` / `compact` 三个 source（清空、压缩、重开旧会话都是应用侧动作）；第4段另两项（钉住的模型不可用是否报
  `MODEL_SELECTION_INVALID`、插件自带 MCP 工具在子会话是否可见）仍需临时探针包 + 用户跑 `scripts/install.ps1`。
  「skill-forge compact 分支已验过」只在会话记忆摘要里，仓库文档与遥测里都没有对应记录，本轮未复核，不当作已验。
- 顺带：那次自发评审对已推送的 `d506df5` / `975294d` 报了 5 条判断题 + 1 条低优先缺失 —— 冷层新增行的事项列没承接被结账的「0.3.1 重装」；
  第9段没记「安装由用户在自己终端跑 `scripts/install.ps1`」这一环；第9段的重装核验证据与冷层行逐字重复；
  第9段尾句与上一行重复，且「不需要宿主实测」与同条里已做 `plugin_list` 核验字面有张力；冷层行里的「0 处不一致」是会变的数字；
  另 `.agents/HANDOFF.md` 第9段开头仍按「第 4 行」指代一个已删的活表行。本轮**未改这些文件**，待用户裁定。
- 遗留：`.tmp/guardrails-probe/` 留在盘上（gitignored，`git check-ignore` 命中）；三个探针会话未归档。

### 补记1：README 的「自发派一次都没出现」已按实测更正，包升 0.3.2

- 触发：用户要求把本段那条反例落到 `review-agents` 的 README。
- 改了什么（只改文档与版本号，两份 agent 定义未改）：
  - `plugins/review-agents/README.md`：「必须**显式点名**」改成「显式点名最可靠」（同一轮实测里主 agent 没被点名也派了）；
    「主 agent 自发派插件 subagent 一次都没出现」改成「有可能自发派，但不可靠」—— 保留早期三轮十次全显式点名与上游 ZCode 0 次的记录，
    加上 2026-12-06 那次反例，并写明只验过 1 次 / 1 个提示词 / 1 个仓库，**不能当成「会自发派」**，要稳定用上仍应点名。
  - 「版本」段加 0.3.2 条目；`.minimax-plugin/plugin.json` 的 `version` 0.3.1 → 0.3.2。
- 活表对应行已结账（重装核验见本节补记2）：追加到冷层 `.agents/archive/handoff-ledger-2026-12.md` 并从活表删除。
- 本段末尾「本轮未改这些文件」指的是对 `d506df5` / `975294d` 那 6 条判断题，仍然未改。

### 补记2：0.3.2 已重装并核验

- 用户在自己终端跑了 `scripts/install.ps1`。核验（2026-12-06）：源码与已装副本的 `plugin.json` 都是 0.3.2；
  6 个文件逐文件 SHA256 比对 0 处不一致、已装目录 0 个多余文件；对已装目录跑 `node scripts/contract-check.mjs "<DataDir>\plugins"` 全绿；
  宿主 `plugin_list` 显示 `review-agents` 0.3.2 enabled；已装 README 里已是新口径（「主 agent 有可能自发派它们，但不可靠」）与 0.3.2 版本条目。
- 纯文档 + 版本号改动，没有重测 subagent 行为。活表那行按投影规则结账入冷层。

### 补记3：测试现场已清理

- `.tmp/guardrails-probe/` 已删除 —— 走运行时回收站通道（`mavis-trash`），不是永久删除，`Test-Path` 复查已不存在。
  `.tmp/hooktests/` 是 `test-hooks.mjs` 故意保留的夹具，未动。
- 三个探针会话已归档（`session_update` 置 `archived: true`，再用 `session_list(archive_filter: "Archived")` 读回确认）：
  `mvs_0be1c23de48a46449c599fcaeebb3f90`（probe-session-rules）、`mvs_df44a4676b3b4c92ba9c1897eaa9db5b`（probe-fork-source）、
  `mvs_5afaa12a393447c8b6f31df022c077c7`（probe-spontaneous-review）。归档可逆，需要原始记录时能取回。
- 本段末尾那条「遗留：`.tmp/guardrails-probe/` 留在盘上；三个探针会话未归档」自此不再成立 —— 原文按本仓惯例不改，以本补记为准。
- 清理后 `git status --porcelain` 为空，`master` 与 `origin/master` 同步。

## 2026-12-06（第9段）review-agents 0.3.1 — README 的 `mcpServers` 口径已更正

- 触发：上一轮盘点确认账本第 4 行（README 口径过期）仍未结，用户选先处理这一项。
- 改了什么（只动文档与版本号，**两份 agent 定义未改**）：
  - `plugins/review-agents/README.md` 的 `mcpServers` 行：删掉「至今未能判定 / 不要当成已封死 MCP」，
    换成第8段的三臂实验结论（带 `mcpServers: []` 的臂工具表里没有 `mcp__codegraph__*`、真调 `mcp_invoke` 报
    `Unknown tool_name`；不写该字段的两个对照臂都拿到），并保留三条限制：去不掉宿主恒定追加的
    `tool_search` / `mcp_invoke`、该臂同时带显式 `tools` 白名单所以两个字段没有纯经验分离、只验过 1 个服务器 1 轮。
  - 同文件「已知限制」第一条补一句：MCP 服务器本身已验到被清空，`mcp_invoke` 去调 MCP 服务器工具会被宿主拒绝。
  - 「版本」段加 0.3.1 条目；`.minimax-plugin/plugin.json` 的 `version` 0.3.0 → 0.3.1（包内内容变了必须升版本）。
- **账本口径更正**：原第 4 行写的是「README 与两份定义里」，实查两份 `agents/*.md` 里没有那段话
  （只有 frontmatter 的 `mcpServers: []`，和「不要用 `tool_search` / `mcp_invoke` 找额外工具」这句 —— 后者仍准确），
  所以只改了 README。
- 验证：三件套实跑全绿（`node scripts/validate.mjs` / `contract-check.mjs` / `test-hooks.mjs`，2026-12-06；
  数字以命令输出为准）。纯文档 + 版本号改动，钩子与 agent 行为无变化，不需要宿主实测。
- 已提交 `975294d`（本段 3 个文件）。已装副本也已更新并核验：`plugin.json` 为 0.3.1、与源码逐文件 SHA256 比对 0 处不一致、
  对已装目录跑 `contract-check` 全绿、宿主 `plugin_list` 显示 `review-agents` 0.3.1 enabled。纯文档 + 版本号改动，不需要宿主实测。
- 活表对应行已结账：追加到冷层 `.agents/archive/handoff-ledger-2026-12.md` 并从活表删除。

## 2026-12-06（第8段）`mcpServers: []` 已判定生效 — 三臂实验 + 一条口径更正

- 触发：用户要实测 `mcpServers: []` 是否清空子会话的 MCP 列表并结账。前置：用户批准把 `codegraph` 置回 `enabled=true`
  （**并选择一直保留**，注册项与 stdio 参数未动），再开新会话 `mvs_d239701f563046578c0dbe5570024299` 派三臂，提示词一字不差、不传 `model`。
- 三臂：`review-agents:standards-reviewer`（显式 `tools` 白名单 + `mcpServers: []`）／内置 `explore`（不写 `mcpServers`）／
  临时自定义 Agent `zz-mcp-probe`（`agent_create` **不支持** `tools` / `mcpServers` 字段，只能全继承；测完已删）。
- 父会话基线：`tool_search` 的 `namespace:"mcp__codegraph"` 与 `query:"codegraph"` 都是 total=0，但工具列表里直接注入了
  `mcp__codegraph__codegraph_explore`，实际调用成功（返回 `scripts/test-hooks.mjs` 的真实源码）。
- **结论：`mcpServers: []` 生效。** 带 `mcpServers: []` 的 standards-reviewer 工具列表里没有任何 `mcp__codegraph__*`；
  不写 `mcpServers` 的 explore 与 zz-mcp-probe 都拿到了 `mcp__codegraph__codegraph_explore`。
  独立核验（不靠自报）：让那个子会话真去 `mcp_invoke` 一次 `mcp__codegraph__codegraph_explore`，宿主返回 `Unknown tool_name`。
- 残留局限：带 `mcpServers: []` 的那一臂同时带显式 `tools` 白名单，本轮没有「显式 `tools` + 不写 `mcpServers`」这一臂，
  两个字段的作用无法纯经验地分开；按契约原文（`tools` 不限制 `mcp__*` 工具，MCP 工具由 `mcpServers` 选）＋白名单实测没去掉
  `tool_search` / `mcp_invoke`，归因到 `mcpServers: []`。要彻底分离得做临时插件包（需用户跑 `install.ps1`），本轮没做。
- **口径更正（此前各段别再照抄）**：`tool_search` 根本不索引 MCP 服务器工具 —— `namespace:"mcp__codegraph"` 与 `query:"codegraph"`
  一律 total=0，哪怕工具已经注入父会话和继承臂。所以早期探针记的「子会话按需工具目录为空（6 次查询全 total=0）」**不能**当作
  MCP 被屏蔽的证据；判定 MCP 可见性只能看工具列表里有没有 `mcp__<server>__*`，或让它真调一次看宿主是否报 `Unknown tool_name`。
- `mcpServers: []` 仍然去不掉宿主恒定追加的 `tool_search` / `mcp_invoke`（与探针阶段一致）。

## 2026-12-06（第7段）review-agents 0.3.0 复测 — 400 字上限两条轴都守住

- 触发：用户重装 0.3.0 后要求开新会话复测。新会话 `mvs_74ba7dd274be4a90bd30cbd85f9afffa` 并行派两个 reviewer（**不传** `model`），
  孙会话 `mvs_c62b8b3e4bcc42aab13ba0993072d45e`（Standards）/ `mvs_99ef3126451c433392e8c90138fc8880`（Spec）。
- 0.3.0 改了什么：「不写过程说明」并进第三条硬约束（仍是三条）；字数口径写明含标点 / `文件:行` / 组标题 / 空行；
  自检改成「数一遍 → 删 → 再数一遍」；Spec 轴补「没有发现的组只写『无』」；frontmatter `description` 与 README 同步。
- 核验方式（探针自报不可信，一律自己核）：`session_get` 核模型与档位；`session_messages(include_tool_outputs: true)` 核真实工具调用与最终回复原文；
  两条原文落 `.tmp/retest030-standards.txt` / `.tmp/retest030-spec.txt`，用 `node` 计字数与代码块标记数。
- **结论：三条硬约束全部守住。** 两个孙会话都是 `effective_model=minimax/MiniMax-M4` + `thinking.effort=high`；
  真实工具调用只有 `read` / `grep` / `glob` / `bash`，全程无 `write` / `edit` / `task`；
  Standards 254 字 / 3 条、Spec 166 字 / 1 条，代码块标记 0 个，每条一行，结尾没有过程说明段。
- 已装副本核实：`<DataDir>/plugins/review-agents` 的 `plugin.json` 为 `0.3.0`，两份定义的第 3 条硬约束都含「不写过程说明」，与源码一致
  —— 这次实测跑的是已装的 0.3.0，不是工作区源码。
- **证据强度有限，别当定论**：每条轴只跑 1 次，diff 只有 42 行改动；Spec 那次的派发提示词里重述了 400 字上限，
  Standards 那次没有 —— 所以 Spec 的 166 字可能部分来自提示词，Standards 在提示词没重述的情况下仍守住，是更硬的那份证据。
- 两条轴报回的发现都是判断题，本轮**未改任何文件**，已入活表待裁定（Spec 轴那条「规格未提版本号与变更记录」是派发规格本身漏了升版本要求，
  而宿主契约要求内容变了必须升版本 —— 不算真问题）。
- 未做：边界用例（缺 diff 命令 / 缺规格 / 要求它写文件 / 要求它再派子 agent）仍未跑。

## 2026-12-06（第6段）review-agents 首次宿主实测 — 模型与工具集如预期，输出超 400 字上限

- 触发：正式包 `review-agents` v0.1.0 装好后，在本会话显式派两个 reviewer 审 `scripts/contract-check.mjs` 的未提交改动。
  派发时**不传** `model` 参数 —— 验的就是定义文件里那几行。
- 前置：已装副本与源码逐文件 SHA256 一致；对已装目录跑 `node scripts/contract-check.mjs "<DataDir>\plugins"` 全绿（数字以实跑为准）。
- **模型与档位生效**：两个子会话 `session_get` 元数据都是 `effective_model=minimax/MiniMax-M4`、`thinking.effort=high`
  —— frontmatter 钉 `model`、以及「`effort` 只随 `model` 生效」这两条在正式包上再次成立（探针阶段的结论见第4段）。
- **只读工具集如预期**：`session_messages(include_tool_outputs: true)` 核真实调用 —— Standards 轴 `bash`(git diff)×1 / `glob`×3 / `read`×2，
  Spec 轴 `bash`×1 / `glob`×1 / `read`×1 / `grep`×1；全程没有 `write` / `edit` / `task`。显式 `tools` 白名单按定义生效。
- **输出超了定义里的 400 字上限**：两条轴的回复都明显超出（Standards 那条含 4 个发现、每个都带代码块）。
  定义写了「总长 400 字以内」但没守住，怎么处理见活表。
- **`mcpServers` 这轮没验到**：两个子会话都没调用 `tool_search` / `mcp_invoke`（派发提示词里让它们别找工具），
  所以 `mcpServers: []` 在正式包上的实际表现没有新信息；「是否清空 MCP 服务器列表」仍未判定，活表那行继续挂着。
- 评审抓到的真 bug 已修：`contract-check.mjs` 三处 `for (const x of m.xxx ?? [])`（skills / agents / hooks）
  在清单数组字段被写坏成数字或对象时会抛 TypeError 打断整轮核对 —— `ok()` 只记不符、拦不住后续代码。
  已统一收敛成 `asList()`，并补 `hooks 必须是数组`；用故意写坏的清单（`.tmp/malformed/` 夹具，未固化进 `test-hooks.mjs`）
  实测不再崩溃、后续包继续核到。文件头补了第三份契约来源 `local-plugin-agents.md` 与覆盖范围两项。
- 未做：边界用例（缺 diff 命令 / 缺规格 / 要求它写文件 / 要求它再派子 agent）这轮没跑。

## 2026-12-06（第5段）codegraph 索引已建并实测，临时 MCP 服务器已停用 — 未提交

- 触发：用户要「测 codegraph」。首查发现 MCP 工具可用，但本仓没有 `.codegraph/`，检索直接被拒。
- 口径更正：上一段记的「用户拍板先不建索引」本轮已推翻 —— 用户改选**建索引 + 补 `.gitignore`**。
- 建索引：`codegraph init -y <本仓绝对路径>`（不 `cd`）。`.codegraph/` 已加进 `.gitignore`，
  `git check-ignore -v .codegraph` 命中，`git status` 不再出现该目录。统计以 `codegraph status` 实查为准。
- 实测检索：`codegraph_explore` 两次查询都返回 `scripts/validate.mjs` 与三个插件 `hooks/lib/io.mjs` 的
  **逐字节原文**（与 `Read` 抽样比对一致），并附调用关系（blast radius）。
- **索引只收 JavaScript**：`codegraph files` 列出的全是 `.mjs`，`scripts/install.ps1` 不在图里 ——
  问安装流程 / PowerShell 侧必须回到 `Read` / `Grep`，codegraph 查不到。
- 停用临时 MCP 服务器：`mcp_server_update` 置 `enabled=false`，`mcp_server_get` 读回确认；配置与 stdio 参数保留未删。
  活表对应行按投影规则移出、记入冷层。
- 未提交：`.gitignore` 与本段均未提交；`plugins/zz-probe/` 仍未跟踪（见活表）。

### 口径更正：`mcpServers: []` 是否清空 MCP 服务器 —— **未能判定**，不是「已屏蔽」

第4段第三轮补测里有三条前提已过期或推不出结论，**旧段原文不改**，以本小节为准：

- 「本机 profile 的 MCP 服务器列表本来就是空的（`mcp_server_list` → `servers: []`）」是 v0.3.1 时点的状态，**已过期**：
  本轮 `mcp_server_get` 读回 `codegraph`（stdio / `node …\npm-shim.js serve --mcp`，`enabled=false`），
  profile 现在有 1 个服务器，只是停用。
- 「不是 `mcpServers: []` 造成的」只对**内置按需命名空间**（`session.manage` / `sidebar` / `browser` / `space`）
  成立 —— 它们不是 MCP 服务器。对 **`mcp` 命名空间推不出这个结论**：当时 profile 零服务器，探针与两个对照
  都只能报 `total=0`，「被 `mcpServers: []` 清空」与「本来就没有」分不开。
- 「只读角色封不死 MCP 的缺口在本机基本落空」依赖「profile 零服务器」这个时点环境，**不是宿主性质**；
  profile 有 ready 服务器时是否仍落空，未验。

**结论口径**：`mcpServers: []` 目前只验到「去不掉宿主恒定追加的 `tool_search` / `mcp_invoke` 两个**工具**」。
它**是否清空 MCP 服务器列表，至今未能判定** —— 不得写成「已屏蔽 / 已清空服务器」。
codegraph 那一轮为什么没判定成、重跑要满足什么条件，见第4段第三轮补测末尾；
前置动作是把 `codegraph` 置回 `enabled=true`（需用户批准）。

### 补记1：本段两处「未提交」标记已过期

段头后缀「— 未提交」与正文「未提交：`.gitignore` 与本段均未提交；`plugins/zz-probe/` 仍未跟踪（见活表）」
是写下时点的状态，现已不成立，**旧段原文不改**，以本补记为准：

- 本段与 `.gitignore` 已随 `ed3096b` 提交，并已推送到 `origin/master`。
- `plugins/zz-probe/` 已删除，四处清理全部完成（本仓源码 / Settings 卸载 / `<DataDir>/plugins/zz-probe/` /
  `<DataDir>/v2/plugin-data/hooks/zz-probe/` 遥测目录）；对应活表行已按投影规则结账（冷层追加 + 活表删除）。
- 删包后两套校验回到三包口径：`node scripts/validate.mjs` 三包通过、`node scripts/contract-check.mjs` 372 项 0 不符。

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

## 2026-12-06（第4段）插件 subagent 能力实测通过 — 探针包 zz-probe

宿主 3.1.24。临时包 `plugins/zz-probe`（两个 subagent + `SubagentStart`/`SubagentStop` 遥测钩子，**未提交**），
用户跑 `install.ps1` 并开新会话后，由本会话用 `task` 派发四轮实测。

### 验到的

- **可派发**：`task` + `agent_name: "<plugin>:<agent>"` 正常完成，无 `Agent type not found`。
- **工具白名单生效**：`tools: [read]` 实际拿到 `read, tool_search, mcp_invoke` —— 宿主**恒定追加**后两个，
  且拿不到 `task`（不能再派子 agent）。`tools` 不限制 MCP 工具（契约本就如此）。
- **`skill` 工具与跨插件预载可用**：`tools: [read, skill]` + `skills: ["mattpocock-skills:tdd"]` →
  自报 `preloaded=mattpocock-skills:tdd`、`tdd=yes`。
- **项目根 `AGENTS.md` 会注入子会话上下文**（临时 marker 文件验证，验完已删）→ 不需要 `injectAgentsMd` 等价字段。
- **`${PLUGIN_ROOT}` 在 subagent 提示词里被替换**成已装目录 `<DataDir>/plugins/zz-probe`；
  而**钩子进程**拿到的是 `v2/plugin-hook-cache/sha256-tree-v1-…` 那份树路径 —— 两者不是同一个根。
- **`SubagentStart` / `SubagentStop` 都触发**：`agent_type` = `zz-probe:zz-probe`（插件）/ `verifier`（内置裸名），
  反向对照成立 → 可用 `matcher: "<plugin>:<agent>"` 精确命中。
  `Start` 载荷键：`agent_id / agent_type / cwd / hook_event_name / model / permission_mode / session_id / transcript_path / turn_id`；
  `Stop` 多出 `agent_transcript_path / last_assistant_message / stop_hook_active`。
- 子会话 `cwd` = 父工作区；子会话元数据 `agentName=worker`、`frameworkType=pi-agent`。

### 与契约不符的一条（重要）

- **派生子会话不继承父会话模型**：父会话 `MiniMax-M4`，但插件 subagent 与内置 `verifier` 的子会话
  在省略 `model` 时都是 `minimax/MiniMax-M3.1-Flash`（variant `thinking`，`session_get` 元数据验证）。
  `local-plugin-agents.md` 写的是「省略 `model` 则继承父会话模型」—— 本机不是这样。
  派发时显式传 `model: "minimax/MiniMax-M4"` 可覆盖并生效。

### 第二轮（v0.2.0，2026-12-06）：frontmatter 的 `model` 与 `disallowedTools`

包升到 0.2.0（4 个 subagent），用户重装并开新会话后派发；`Settings → Plugins → Local` 无扫描诊断
（钉 `model` 没有导致整包被拒）。

- **`model` 被尊重**：frontmatter 写 `model: minimax/MiniMax-M4` 的 `zz-model-probe`，
  子会话 `effective_model` = `minimax/MiniMax-M4`（`session_get` 元数据验证，探针自报同样是 M4）。
  同批未写 `model` 的 `zz-deny-probe` 仍是 `minimax/MiniMax-M3.1-Flash` —— 与第一轮一致。
  → **评审类角色可以钉模型**；上游「分发源不钉模型」的规矩在本机要改。
- **`disallowedTools` 是空操作**（在显式写了 `tools` 的情况下）：`tools: [read]` +
  `disallowedTools: [mcp_invoke, tool_search]` 仍自报 `tools=read, tool_search, mcp_invoke`、
  `mcpinvoke=yes`、`toolsearch=yes`。契约写的是「从**继承**集合里移除」，显式 `tools` 时不生效。
  → 只读角色目前**封不死 MCP**；`tools` 只挡原生写工具。
- `effort` 仍未测（探针自报 `effort=unknown`；两个子会话元数据都是 `thinking.effort=default`）。
- 派发层**没有**传 `model`（这一轮验的就是定义文件那一行）。

### 第三轮（v0.3.0，2026-12-06）：`mcpServers: []`、继承模式黑名单、`effort`

包升到 0.3.0（8 个 subagent），用户重装并开新会话后派发四个探针；无扫描诊断。

- **`mcpServers: []` 去不掉宿主追加的两个工具**：`tools: [read]` + `mcpServers: []` 仍自报
  `tools=read, tool_search, mcp_invoke`、`mcpinvoke=yes`、`toolsearch=yes`。
  「服务器本身是否被清空」这次**没能判定** —— 探针被禁止调用 `tool_search`，而它的工具表里本来就没有 `mcp__*` 条目。
- **继承模式（不写 `tools`）+ `disallowedTools` 对原生工具有效、对那两个宿主工具无效**：
  `disallowedTools: [bash, write, edit, mcp_invoke, tool_search]` → `bash/write/edit` 全 `no`，
  但 `mcpinvoke=yes`、`toolsearch=yes`。
- **继承模式会把 `task` 给子 agent**（自报 `task=yes`）—— 与契约「插件 subagent 不能再派」冲突。
  继承集合实测为：`read, grep, glob, skill, self_reminder, request_feature_enable, web_fetch, web_search,
  task_query, task_output, task_stop, tool_search, mcp_invoke, website_deploy`。
  → **正式定义必须显式写 `tools` 白名单**（白名单模式下第一轮实测没有 `task`），不要用继承模式。
- **`effort` 与 `model` 同写时被尊重**：`model: minimax/MiniMax-M4` + `effort: high` 的子会话
  元数据 `thinking.effort=high`（探针自报 `unknown`，只能靠元数据）。
- **`effort` 不写 `model` 时被忽略**：只写 `effort: high` 的子会话是 `MiniMax-M3.1-Flash` + `thinking.effort=default`
  —— 契约「`effort` 只随 `model` 生效」成立。
- 合法档位（本机模型目录 + 官方文档）：`low / medium / high / xhigh / max`（M3 是 toggle）。
- **结论：只读角色在定义层封不死 MCP**。能做到的是「没有原生写工具（`write`/`edit`/`bash`）」
  + 提示词约束 + 继承父会话权限模式与工具审批；`tool_search` / `mcp_invoke` 两条路都去不掉。

### 第三轮补测（v0.3.1，2026-12-06）：放开 `tool_search` 后发现子会话的按需工具目录是空的

v0.3.1 把 `zz-nomcp-probe` 的 `tools` 改成 `[read, tool_search]`（`mcpServers: []` 不变），
让它做两次只读枚举。结论与两个对照一起看：

- **`mcpServers: []` 是否清空服务器列表：仍无法判定。** 本机 profile 的 MCP 服务器列表本来就是空的
  （`mcp_server_list` → `servers: []`），父会话 `tool_search(namespace:"mcp")` 也只有 5 个内置
  `mcp` 命名空间工具（`mcp_server_*`，需 `mcp-manage` 技能）+ `mcp_browser`，零个 `mcp__<服务器>__*`。
- **子会话（task 子会话）的 `tool_search` 目录是空的**：四次查询 `namespace:"session.manage"`、
  `namespace:"sidebar"`、`query:"browser"`、`query:"space"` 全部返回
  `{"hits":[],"total":0,"returned":0}`；父会话同样查询都有命中。
  已用 `session_messages`（`include_tool_outputs`）核过真实工具调用记录，**不是探针自报错**。
- **不是 `mcpServers: []` 造成的，也不是缺 `skill` 工具造成的**：不写 `mcpServers` 的 `zz-probe`、
  带 `skill` 的 `zz-skill-probe` 两个对照，报的同样是 `mcp` 命名空间 `total=0`。
- 工具本身仍在子会话工具表里（`tool_search` / `mcp_invoke` 都在），只是**目录里没有可发现的东西**。
  推测这些内置按需工具是根会话/桌面会话作用域（`mcp_browser` 自述 SESSION-SCOPED），子会话不继承 —— **推测，未证**。
- **实际影响**：只读角色「封不死 MCP」的缺口在本机**基本落空** —— `mcp_invoke` 在子会话里没有可调用的目标。
  仍未验：插件自带的 MCP 工具在子会话是否可见；profile 有真实 ready 服务器时子会话能否看到。
  2026-12-06 补：codegraph MCP 注册后试过一轮 —— 本会话（注册前启动）父会话自己就看不到它，
  派出的 `zz-probe` / `zz-nomcp-probe` 两个子会话三次枚举（`namespace:"mcp"`、`namespace:"mcp__codegraph"`、
  `query:"codegraph"`）也全是 `hits:[] total:0`（已用 `session_messages` 核过真实返回），
  因此**分不清「子会话不继承 profile 服务器」和「本会话没加载」**；随后该服务器已被另一会话停用（`enabled=false`）。
  要判定必须在「父会话 `tool_search` 能看到 `mcp__codegraph__codegraph_explore`」的会话里重跑对照。

### 还没验的（要重装 + 开新会话）

- **模型不可用时是否真报 `MODEL_SELECTION_INVALID`、是否不回退父模型**仍未测（钉 `model` 已验有效）。
- `mcpServers: []` 是否清空了 MCP 服务器本身 —— **本机无法判定**（profile 零服务器 + 子会话按需目录为空，见第三轮补测）。
  要判定必须先让 profile 里有一个 ready 的 MCP 服务器。
- 插件自带的 MCP 工具（Plugin tools）在子会话是否可见；profile 有真实 ready 服务器时子会话能否看到。
- 主 agent 会不会**自发**派插件 subagent（三轮十次全是我显式点名；上游 ZCode 实测是 0 次自发）。

### 顺带

- `validate.mjs` 与 `contract-check.mjs` **都不校验 subagent frontmatter**（只查清单引用的文件存在），
  探针的 frontmatter 是按 `local-plugin-agents.md` 手工逐条核的。
- 探针钩子直调时踩到：PowerShell 5.1 管道喂 node stdin 会带 U+FEFF BOM，解析前必须剥（已记入记忆候选）。

