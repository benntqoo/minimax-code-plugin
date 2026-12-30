# review-agents

两个只读代码评审 subagent，做成 **Agent-only** 插件包（没有 skills / hooks / MCP / App）。
移植自上游 `zcode-plugin` 的 `subagents/standards-reviewer.md` 与 `subagents/spec-reviewer.md`，
定义方式按 MiniMax Code 宿主 3.1.24 的实测结果改过，不是照抄。

> **分工说明**：`review-agents` 为通用评审包；JTStudio 审查流程由 `zcode-plugin` 的 `jtstudio-code-review` 承担，MiniMax 不承担 JTStudio 审查执行。

## 两个 agent

| agent | 派发名 | 只回答 |
|---|---|---|
| standards-reviewer | `review-agents:standards-reviewer` | 这段代码写得不合规矩的地方在哪（仓库成文规范 + Fowler 坏味道基线） |
| spec-reviewer | `review-agents:spec-reviewer` | 这段代码有没有照规格做（缺失 / 多做 / 做错） |

两条轴成对并行派发，各自的输出是硬约束：**总长 400 字以内、最多 5 条、输出里只有发现本身**（不贴代码块、不写过程说明），
每条一行给 `文件:行` 与依据；都不改文件、不提交。

## 怎么派发

**显式点名最可靠** —— 用 `task` 工具，`agent_name` 填上表的派发名（实测也出现过主 agent 自发派的情况，见本节末尾）：

```
task agent_name="review-agents:standards-reviewer"
     prompt="diff 命令：git diff <定点>...HEAD；提交列表：…；规范来源：…"
```

派发消息里要给出 diff 命令、提交列表，以及规范来源清单（standards 轴）或规格（spec 轴）。
缺 diff 命令时 agent 只回一句「无法评审：缺 diff 命令」，不会自己猜定点。

**主 agent 有可能自发派它们，但不可靠**：早期探针三轮十次派发全部是显式点名，自发派一次都没出现
（上游 ZCode 实测同样是 0 次）。2026-12-06 复测出现了一次反例 —— 新会话的提示词只要求「审一下最近一次提交有没有问题」
（不含 review-agents / 插件 / subagent / 派 这类词），主 agent 自己并行派了 `review-agents:standards-reviewer`
与 `review-agents:spec-reviewer`。只验过 1 次、1 个提示词、1 个仓库，所以**不能当成「会自发派」**；
要稳定用上它们，仍应在项目规则或派发消息里点名。

## 定义里的取舍（都来自实测）

| 字段 | 取值 | 为什么 |
|---|---|---|
| `model` | `minimax/MiniMax-M4` | 省略 `model` 时子会话落到 `minimax/MiniMax-M3.1-Flash`，父会话是 M4 也不继承 —— 与契约写的「省略则继承父会话模型」不符。评审类角色质量敏感，所以钉住。 |
| `effort` | `high` | `effort` 只在与 `model` 同写时生效（实测 `thinking.effort=high`）；只写 `effort` 会被忽略。 |
| `tools` | `read` / `grep` / `glob` / `bash` | 显式白名单：白名单模式下子会话拿不到 `task`（不能再派）。**不要改成继承模式** —— 不写 `tools` 时继承集合里有 `task` 和 `website_deploy`。`bash` 是为了跑 `git diff`，只读靠提示词约束。 |
| `mcpServers` | `[]` | 契约说 `[]` 关闭 MCP。**实测已判定生效**：带 `mcpServers: []` 的子会话工具表里没有任何 `mcp__<服务器>__*`，真调一次 `mcp_invoke` 宿主报 `Unknown tool_name`；不写该字段的两个对照臂都拿到了 `mcp__codegraph__codegraph_explore`。**注意**：它去不掉宿主恒定追加的 `tool_search` / `mcp_invoke` 两个工具本身；本轮那一臂同时写了显式 `tools` 白名单，两个字段的作用没有纯经验地分开（归因依据是契约原文 + 白名单实测没去掉那两个工具）；只验过 1 个服务器、1 轮。 |
| `disallowedTools` | 不写 | 实测在显式写了 `tools` 时它是空操作，写了反而误导。 |

## 已知限制

- **只读靠提示词 + 权限审批，不是定义层封死。** `tools` 只挡原生写工具（这里没给 `write` / `edit`），
  但给了 `bash`；`tool_search` / `mcp_invoke` 是宿主恒定追加的，去不掉 —— 不过 MCP 服务器本身已判定被
  `mcpServers: []` 清空（归因限制见上表），`mcp_invoke` 去调 MCP 服务器工具时宿主会报 `Unknown tool_name`。
- **钉住的模型不可用时会怎样没验过。** 契约写的是报 `MODEL_SELECTION_INVALID` 且不回退父模型，本机未实测。
- **两套校验都不校验 subagent frontmatter**（`validate.mjs` 与 `contract-check.mjs` 只查清单引用的文件存在）。
  改 frontmatter 后要对照宿主 `plugin-creator` 的 `local-plugin-agents.md` 手工逐条核。
- **需要支持插件 subagent 的宿主版本。** 没有 tolerant 解析的老客户端遇到 `agents` 字段会整包 `MANIFEST_SCHEMA_INVALID`。

## 安装与校验

1. 改完跑**整仓**校验（不能只 `--dir`，`install.ps1` 任一包失败即中止）：
   `node scripts/validate.mjs`、`node scripts/contract-check.mjs`
2. **由用户在自己终端跑** `powershell -ExecutionPolicy Bypass -File D:\Code\JTStudio\minimax-code-plugin\scripts\install.ps1`
   （Agent 会话被运行时安全策略拦住）。脚本遍历 `plugins/` 下所有目录，新包自动安装。
3. **开新会话**，在 `Settings → Plugins → Local` 确认 `review-agents` 出现且没有扫描诊断。
4. 宿主实测：显式派一次两个 agent，用 `session_get` 核模型与档位，
   用 `session_messages(include_tool_outputs: true)` 核真实工具调用（探针自报不可信）。

## 版本

- 0.1.0 初版：两个 reviewer，定义方式按宿主实测结果定。
- 0.2.0 输出收成硬约束：总长 400 字以内、最多 5 条、不贴代码块、每条一行；frontmatter 的 `description` 同步写明上限。
  起因是 0.1.0 宿主实测两条轴的回复都明显超出「400 字以内」。
- 0.3.0 把「不写过程说明」并进第三条硬约束（原来只是正文里的一句嘱咐，模型没当硬规则）。
  起因是 0.2.0 复测：Standards 守住、Spec 超限 —— 两条都还在结尾写了一段「查了哪些文件 / 怎么核对的」说明。
- 0.3.1 口径更正：`mcpServers: []` 已实测判定生效（三臂实验，见上表），0.3.0 及以前写的
  「是否清空 MCP 服务器列表至今未能判定」已过期。只改文档，没有改两份 agent 定义。
- 0.3.2 口径更正：「主 agent 自发派插件 subagent 一次都没出现」已过期 —— 2026-12-06 复测出现一次反例
  （提示词不提这两个 agent，主 agent 自己并行派了两条轴）。1 次只是反例，不等于「会自发派」，所以本节仍建议显式点名。
  只改文档，没有改两份 agent 定义。
- 0.3.3 三条判断题裁定：版本说明删掉单次实测字数（只留「Standards 守住、Spec 超限」）；
  `spec-reviewer.md` 第 3 条显式豁免组标题（组标题是输出格式的一部分，不算过程说明）；
  两份定义的三条硬上限保持重复 —— 刻意让两条轴各自自洽，宿主没有共享片段的落点。
