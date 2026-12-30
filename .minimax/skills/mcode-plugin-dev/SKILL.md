---
name: mcode-plugin-dev
description: 开发与维护本仓（minimax-code-plugin）的 MiniMax Code 本地插件时使用 —— 改 plugins/<name> 的清单、钩子、技能或脚本，判断某个写法宿主允不允许，以及改完怎么校验、怎么装、怎么在宿主里验到。覆盖宿主契约的硬限制（清单字段、包体与路径、钩子 handler 与事件、预算与输出边界、能力红线）、本仓三件套自检的覆盖范围与已知偏差，以及官方投稿与本地安装的规则差异。钩子规则的宿主实测见 hook-host-verify，社区 PR 同步见 community-pr-sync。
---

# MiniMax Code 插件开发与本仓维护

## 真源在哪（别背结论，写之前现查）

契约**不在本仓**，宿主版本一换就会变：

- **本地插件契约**：宿主内置技能 `plugin-creator` 的 references —— `local-plugin-v1.md`（清单、包体与路径、各能力文件）、`local-plugin-hooks.md`（事件表、handler 字段、输出与边界）、`local-plugin-agents.md`、`local-plugin-appearance.md`。用 `skill` 工具加载 `plugin-creator` 再读；文件在 activeDataDir 的 `.builtin-skills/` 下，**别写死路径**。
- **官方投稿规范（公开文档）**：<https://agent.minimax.cn/docs/code/agents/plugin-submission.md>。它与本地契约**不完全一致**（见最后一节）。
- 换宿主版本后，必须对照上面两份重新核对 `scripts/contract-check.mjs` 里的常量。

## 硬限制速查

### 清单 `.minimax-plugin/plugin.json`

- 必填 11 项：`schemaVersion`（=1）、`name`、`version`、`description`、`author`、`icon`、`category`、`exampleQueries`、`apps`、`mcpServers`、`skills`。可选：`displayName`、`darkIcon`、`hooks`、`agents`、`$schema`。
- **未文档化的顶层字段会被忽略（带诊断）且永不生效** —— 别指望靠加字段加能力。
- `name` 匹配 `^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$`（官方投稿另限 80 字符）；`category` 只能取 10 个固定值之一；`version` 是 SemVer，**包内任何内容变了就必须升版本**。
- `exampleQueries`：官方投稿是 0–3 条、每条非空且 ≤4096 字符；本仓 `contract-check.mjs` 自定更严（1–3 条）。
- `icon` 必须存在且扩展名与文件魔数相符（png/jpg/jpeg/webp）。`darkIcon` 本地允许，**官方投稿禁止**。
- 至少保留一种有效能力；Hook-only / Agent-only / App-only 的本地包是合法的。
- `agents` 字段需要支持 subagent 的宿主版本：**没有 tolerant 解析的老客户端会整包 `MANIFEST_SCHEMA_INVALID`**。本仓四个包里，memory-loop / project-guardrails / skill-forge 写的是 `"agents": []`，`review-agents` 写了两个 subagent；若要兼容老客户端可考虑省略 `agents`（未实测）。

### 包体与路径

- 上限：≤2048 条目（含目录）、≤1024 普通文件、单文件 ≤16 MiB、总计 ≤64 MiB、路径 ≤512 ASCII 字节、单段 ≤128 字节、深度 ≤16 段。限制覆盖**整个包**，包括清单没引用的文件。
- 路径段必须匹配 `^[A-Za-z0-9._-]+$`，不能为空、`.`、`..` 或以 `.` 结尾；禁反斜杠、Unicode 文件名、大小写冲突（含 `Skills/demo` vs `skills/demo` 这种父子前缀冲突）、Windows 保留名（`CON`/`NUL`/`COM1`…）。
- 只允许普通文件与目录：禁符号链接、硬链接、socket、FIFO、设备。
- 清单里的路径一律相对 + `/`；禁绝对路径、`..`、安装生命周期脚本（`preinstall`/`postinstall`）、平台专属二进制、依赖可执行位的文件、密钥。

### 钩子 `hooks/hooks.json`

- 11 个事件：`SessionStart`、`SessionEnd`、`UserPromptSubmit`、`PreToolUse`、`PermissionRequest`、`PostToolUse`、`SubagentStart`、`SubagentStop`、`Stop`、`PreCompact`、`PostCompact`。
- `matcher` 可省略（每次都跑）。写了就要精确值或 `|` 分隔的精确值，≤256 字符，**区分大小写**，禁前瞻/反向引用/嵌套病态正则。匹配目标：`SessionStart`→`source`（startup/resume/clear/compact/fork）、`SessionEnd`→`reason`、工具类事件→`tool_name`（原生小写名 `bash`/`read`/`write`/`edit`/`task`，不是 `Bash`/`Agent`）、`Subagent*`→`agent_type`、`Pre/PostCompact`→`trigger`（manual/auto）。`UserPromptSubmit` 与 `Stop` 的 matcher 被忽略，**必须省略**。
- handler 契约只授权 4 个字段：`type: "command"`、非空 `command`、可选非空 `commandWindows`、可选整数 `timeout`（1–10 秒，默认 5）。`name` **不在授权列表里** —— 它只在用户级/项目级 `hooks.json` 里合法（那份文档明确写了可选 `name`，≤64 字符）；插件钩子参考只说「只应写这四个字段」，本仓按未授权处理。
- 禁 `async`、`asyncRewake`、`args`、`shell`、`if`、prompt、agent、HTTP、`mcp_tool` 等任何其它字段或类型。不支持的 handler 被跳过但不废掉插件的其它能力；一个包最多 64 个可执行 handler。
- 预算：同一事件所有匹配的 handler **共享 15 秒**，`SessionEnd` 合计只有 3 秒；最多 8 个命令并发，后面的批次可能还没启动就超时。
- 边界：stdin ≤1 MiB；stdout / stderr 各 ≤64 KiB；注入文本 ≤65536 字符；超时、取消、输出溢出都会直接杀进程。
- 环境：进程 **cwd 是当前轮工作区，不是插件目录** —— 脚本不能依赖相对路径。注入变量：`PLUGIN_ROOT` / `MINIMAX_PLUGIN_ROOT`（只读包根）、`PLUGIN_DATA`（唯一可写的持久状态目录）、`MINIMAX_PROJECT_DIR`（当前轮工作区）。不要往 `PLUGIN_ROOT` 写状态，不依赖 `/tmp`、Bash、可执行位，也不假设宿主自带 `node`；展开的路径要加引号。
- 退出码：0 成功（`SessionStart` / `UserPromptSubmit` 的纯文本 stdout 直接当上下文注入）；2 阻断（`PreToolUse` 拒绝工具、`UserPromptSubmit` 拦提示、`Stop`/`SubagentStop` 让 Agent 继续、`PreCompact` 推迟压缩、`PostToolUse` 把理由加成上下文、`PermissionRequest` 无效、其余事件无效只记失败）；其它退出码 = 失败但 **fail-open**。stdout 是合法 JSON 对象时以 JSON 为准，但**挡不住 exit 2 的阻断**。
- 输出形状别自创：只有 `hookSpecificOutput.additionalContext`、`PreToolUse` 的 `updatedInput` / `permissionDecision` / `additionalContext`、`PermissionRequest` 的 `decision.behavior`、`Stop`/`SubagentStop`/`PreCompact`/`UserPromptSubmit` 的顶层 `decision:"block"`。不支持 `PermissionRequest.updatedPermissions`；`PostToolUse` 不能替换工具结果。
- `Stop` 阻断会让 Agent 继续，**必须检查 `stop_hook_active` 并在 `PLUGIN_DATA` 里做一次性守卫**，否则死循环。次数上限出自用户级/项目级 hooks 文档（`minimax-code-product/references/hooks.md`：不处理 `stop_hook_active` 时一轮最多多跑 8 次）；插件钩子参考只要求「继续一次 + 自己做守卫」，别把 8 当插件契约条款。
- 生命周期细节：被 deny 的工具**不会**产生 `PostToolUse`；`Stop`/`SubagentStop` 只在正常完成时触发（取消/失败不触发）；`SessionEnd` 不覆盖删除会话与正常退出；侧边栏切换不会触发 `SessionStart`。

### 各能力红线

| 能力 | 红线 |
|---|---|
| Skill | `skills/<name>/SKILL.md`；frontmatter `name` == 目录名、`description` 非空；同包内不能重名；运行时以 `<plugin>:<skill>` 暴露 |
| MCP | 只有 `stdio` / `streamable-http` / `sse`；无 `http` 别名、无 auth/OAuth/refresh；`stdio.command` 不能带路径（包内脚本走相对 `args`）；`timeout` 是正整数毫秒；`headers`/`env` 里不许写密钥 |
| App | `<name>.app.json` 只有 `schemaVersion` + `provider`（+ 可选 `$schema`）；`provider` 必须是 MiniMax 确认过的 Connector id；同一 provider 只能一个文件 |
| Subagent | `agents/<name>.md` 平铺（不读嵌套目录）；frontmatter 同 Custom Agent；`tools` 只写原生名且**不能写 `task`**；禁 `hooks`、`permissionMode`、`x-mavis.avatar`、`x-mavis.defaultWorkspaceDir`；`<plugin>:<agent>` ≤64 字符；名为 `agent` 的插件不能带 subagent |

本仓不用外观与扩展（`hooks.json` 里带 `modules` 的是另一类包，见 `extension-creator`）。

## 本仓自检三件套（先跑，再下结论）

| 命令 | 查什么 | 不查什么 |
|---|---|---|
| `node scripts/validate.mjs [--root <目录>] [--dir <插件名>]` | JSON 严格解析（重复键/注释/尾逗号/BOM）、清单必填、图标魔数、Skill frontmatter、Hook 事件与字段、引用文件存在、路径不越界、包体上限、`.mjs` 语法 | 白名单是**本仓自写假设**，通过 ≠ 符合宿主契约 |
| `node scripts/contract-check.mjs ["<DataDir>\plugins"]` | 把宿主契约抄成可执行检查；期望清单固定为三个包，指错目录不会假绿 | 共享事件预算、stdout/注入体积边界、各事件输出形状、宿主是否真有 `node` |
| `node scripts/test-hooks.mjs` | 直调钩子脚本与 CLI，夹具落在 `.tmp/hooktests/`（故意不删） | **不读** `.agents/guardrails.json`，**不过宿主派发** |

2026-12-06 实跑基线：validate 四个包全过；contract-check 源码与已装目录均 445 项 0 不符；test-hooks 28/28。**数字会变，别抄进结论**（README 已同步为这一轮实跑值；HANDOFF 与冷层历史段落里的旧数字是当时记录，按本仓惯例不改）。

已知偏差，别当契约：

- `validate.mjs` 的 handler 字段白名单含 `name`，契约不允许 → 以 `contract-check.mjs` 为准。
- `contract-check.mjs` 要求 `exampleQueries` 1–3 条；本地参考没规定条数，官方投稿文档写 0–3 → 本仓自定更严。
- `contract-check.mjs` 要求 `command` 必须含 `${PLUGIN_ROOT}` 且带引号 —— 本仓额外约束，不是宿主条款。
- 三件套都覆盖不到的（预算、体积、输出形状、node 可用性）只能靠宿主实测。

## 改源码 → 校验 → 安装 → 宿主实测

1. 改 `plugins/<name>/`（清单 / 钩子 / 技能 / 脚本）。
2. 包内容变了就升 `.minimax-plugin/plugin.json` 的 `version`（社区副本另见 `community-pr-sync`）。
3. 跑三件套，全绿再继续。
4. 安装：**必须由用户在自己终端跑** `powershell -ExecutionPolicy Bypass -File D:\Code\JTStudio\minimax-code-plugin\scripts\install.ps1`。Agent 会话被运行时安全策略拦住，连 `-CheckOnly` 都跑不了。脚本会先 validate → 逐项复制 → 查 `__MINIMAX_PLUGIN_ROOT__` 占位符 → 用 `--root <DataDir>/plugins --dir <name>` 校验**装出来的包**。
5. 对已装目录再跑 `node scripts/contract-check.mjs "<DataDir>\plugins"`，并逐文件 SHA256 比对源码与已装副本 —— 不一致时宿主实测只代表已装副本。
6. **开新会话**（钩子配置在会话启动时快照，不热加载）；在 `Settings → Plugins → Local` 确认四个包都在、没有扫描诊断。
7. 宿主实测按 `hook-host-verify` 做；验完把结论写回 `.agents/HANDOFF.md` 的活账本。

## 坑

- **安装是非破坏性覆盖**：只逐项复制，不删目标目录。源码里删掉的文件会残留（脚本只警告）。已装 `hooks.json` 还引用已删脚本时，validate 报「脚本不存在」，运行时该钩子失败放行 —— 会话不卡但功能失效。删源码文件后要人工清已装目录。
- **`install.ps1` 必须存 UTF-8 with BOM**：PowerShell 5.1 把无 BOM 的 UTF-8 按 ANSI 代码页解码，中文注释乱码后报「字符串缺少终止符」。校验语法用 `Parser.ParseFile`（走磁盘解码），`ParseInput` 喂字符串会漏掉这个问题。
- **钩子脚本不能依赖相对路径**（cwd 是当前轮工作区）；`PLUGIN_DATA` 缺失时本仓退回系统临时目录，别把它当硬依赖。
- **宿主不保证自带 `node`**：本机 v22.16.0 已验证，钩子依赖 PATH 里的 `node`。
- **fail-open 是刻意的**（防手滑，不是安全边界）：配置读不到、JSON 坏、正则写错一律放行；遥测 `${PLUGIN_DATA}/telemetry.jsonl` 里区分 `pass` 与 `fail_open`。
- **`PreToolUse` 每次工具调用都起进程**，延迟会累积；把 matcher 收窄成 `bash|write|edit` 会让针对其它工具的规则**静默失效**。
- **注入体积**：本仓自设上限，因为宿主 stdout 64 KiB 溢出即杀进程 —— `context[]` ≤20000 **字节**（`session-rules.mjs` 按字节记账，中文 3 字节/字）、entrypoints 单条硬上限 4000 字符且总计 ≤6000 字符（`lib/entrypoints.mjs`）、`MEMORY.md` ≤4000 字符（`recall-memory.mjs`，可用 `MEMORY_LOOP_MAX_CHARS` 覆盖）。
- **遥测落点**：`${PLUGIN_DATA}/telemetry.jsonl`，宿主实际给的是 `<dataDir>/v2/plugin-data/hooks/<插件名>/`；`PLUGIN_TELEMETRY=off` 或 `CI` 时不写；自带轮转（512 KB / 2000 行）。
- **图标**：原图标与宿主内置 Productivity 图标池**逐字节相同**（2026-12-06 核验：project-guardrails 与 skill-forge = `productivity-1.png`，memory-loop = `productivity-2.png`，dark 同名对应），公开再分发许可不明。用户 2026-12-06 拍板换成自绘 512×512 PNG：`icon.png` / `icon-dark.png` **文件名不变**，所以清单的 `icon` / `darkIcon` 路径不用改，但**改图标内容必须升 `version`**。社区 PR 不带图标。

## 三条分发路径的规则不同

| 路径 | hooks | darkIcon | agents | 备注 |
|---|---|---|---|---|
| 本地安装 `<DataDir>/plugins` | 允许 | 允许 | 允许（需宿主版本） | 本仓四个包只能走这条 |
| 官方市场投稿（表单） | **不受理**：勿提交 `hooks` 字段或 Hook JSON，扩展（`modules`）也不受理 | **禁止声明**（当前生产发布只接受默认 `icon`） | 文档未提及 → 视为不在受理范围（**推断**） | 只受理 App / MCP / Skill；更新时 `name` 不能改、需维护权证明、内容变了必须升版本；跨区域要拆两份提交；ZIP 根目录必须直接含 `.minimax-plugin/plugin.json` |
| 社区仓 `MiniMax-AI/MiniMax-Code-Plugins` | 受理，但布局与字段不同 | 不带 | 不带 | 见 `community-pr-sync` |

## 自检

- 改的每个字段都能在 `plugin-creator` 的 references 里找到出处；找不到就说明是自创字段。
- 三件套全绿，且已装目录的 contract-check 也全绿。
- 没有把本仓自定的更严规则（exampleQueries ≥1、`${PLUGIN_ROOT}` 必带、注入体积上限）说成宿主契约。
- 没有把 README / HANDOFF 里的历史数字当现状引用。
