# minimax-code-plugin

**MiniMax Code 的本地插件源码仓** —— 把 `zcode-plugin`（ZCode 插件市场）里的三个机制插件
与两个代码评审 subagent 移植成 MiniMax Code 的本地插件：安装一次，钩子直接派发，不需要逐仓库开信任。

| 插件 | 一句话 | 钩子 |
|---|---|---|
| [`skill-forge`](plugins/skill-forge) | 多步任务后自动把可复用做法沉淀成**项目级** skill，用的时候顺手修正已有 skill | `Stop` + `SessionStart(compact\|clear)` |
| [`memory-loop`](plugins/memory-loop) | 闭合记忆回路：agent 收尾时用 `memory-add` 技能写事实候选 → `memory-loop` 技能蒸馏成 `MEMORY.md` → 会话开场自动注入 | `SessionStart` |
| [`project-guardrails`](plugins/project-guardrails) | 项目级约定、工具规则、会话开场账本索引，由**用户级**插件代读 | `SessionStart` ×2 + `PreToolUse` |
| [`review-agents`](plugins/review-agents) | 两个只读代码评审 subagent（Standards / Spec 两条轴），移植自上游的两个 reviewer 定义 | 无（Agent-only 包） |

四个插件各成一个独立包，可单独启停。

---

## 目录结构

```
minimax-code-plugin\
├── plugins/
│   ├── skill-forge/            每个插件是一个独立包
│   │   ├── .minimax-plugin/plugin.json
│   │   ├── icon.png / icon-dark.png
│   │   ├── skills/<name>/SKILL.md
│   │   ├── hooks/hooks.json + *.mjs
│   │   └── README.md           该插件的移植说明与差异表
│   ├── memory-loop/
│   ├── project-guardrails/
│   └── review-agents/          Agent-only：agents/<name>.md，没有 hooks / skills
├── scripts/
│   ├── validate.mjs            静态校验（清单/JSON/图标/包体/脚本语法）
│   ├── contract-check.mjs      宿主契约核对（对照运行时内置的权威参考逐条查）
│   ├── test-hooks.mjs          钩子直调用例（28 项断言）
│   └── install.ps1             校验 → 复制到数据目录 → 检查无写死路径 → 复校
├── .minimax/skills/            项目级 skill（本项目专属做法，随仓入库）
├── NOTICE.md                   上游归属与移植改动清单
└── LICENSE                     MIT
```

## 安装

```powershell
powershell -ExecutionPolicy Bypass -File scripts\install.ps1
```

默认装到 `<DataDir>/plugins/<name>/`；别的数据目录用
`-DataDir '<其它数据目录>/.minimax'`。

脚本做四件事：

1. 跑 `scripts/validate.mjs` —— **静态校验不过就不装**
2. 复制到 `<DataDir>/plugins/<name>/`（目标已存在且是同名插件才覆盖，否则停下来问）
3. 检查包里没有写死的本机绝对路径（插件根路径由钩子在运行时注入，见下）
4. 对装出来的包再校验一次

**装完还要做两件事：**

- MiniMax Code 会**自动扫描**本地插件 —— 在 `Settings → Plugins → Local` 确认四个插件都出现、
  没有扫描诊断。
- **开新会话** —— 钩子配置在会话启动时快照，运行中的会话不会热加载。

## 验证

```powershell
node scripts\validate.mjs        # 静态校验：清单/JSON/图标/包体上限/脚本语法
node scripts\contract-check.mjs   # 宿主契约核对：把官方契约条款抄成可执行检查
node scripts\test-hooks.mjs      # 钩子直调：28 项断言，不需要装插件、不需要开新会话
```

`validate.mjs` 的白名单是本仓自己写的假设，**「validate 通过」只等于通过了这套自检，不等于符合宿主契约**。
`contract-check.mjs` 直接对照运行时内置的权威参考（`plugin-creator/references/local-plugin-v1.md`
与 `local-plugin-hooks.md`：清单字段、事件表、handler 字段白名单、`timeout` 1–10 秒、matcher 语义、
包体与路径限制）逐条核对 —— 它曾当场抓出 `exampleQueries` 超上限（契约 0–3 条）这类自检漏掉的问题。
契约参考文件在运行时内置 skill 里，不在本仓内；换宿主版本后要重新核对一次脚本里的常量。

装好之后的端到端验证：

1. 开新会话，看会话顶部有没有 `[guardrails]` / `[entrypoints]` / `[memory-loop]` / `[skill-forge]` 前缀的注入块。
   `[memory-loop]` 每次都会发（插件根 + 「怎样新增事实」提示）；`[guardrails]` 要项目里有
   `guardrails.json` 的 `context[]`；`[entrypoints]` 要项目里有账本载体；`[skill-forge]` 只在
   compact / clear 之后发。
2. 在项目里试一条会被规则拦的操作 —— 例如配置里禁了 `npm install`，执行 `bash` 时应看到
   `[guardrails]` 的拒绝理由。
3. 跑一个踩坑的多步任务，看回复末尾有没有写入 `<项目>/.minimax/skills/` 的动作。

## 与 ZCode 版的差异（移植必读）

| 项 | ZCode | MiniMax Code（本仓） |
|---|---|---|
| 清单 | `.zcode-plugin/plugin.json` | `.minimax-plugin/plugin.json` |
| 钩子 handler | `type:"process"` + `args[]` + `timeoutMs` | `type:"command"` + `commandWindows` + `timeout`（**秒**，1–10） |
| 插件根变量 | `${ZCODE_PLUGIN_ROOT}` | `${PLUGIN_ROOT}` / `${PLUGIN_DATA}` |
| 工具名 | `Edit` / `Write` | 原生小写 `edit` / `write` |
| 命令入口 | 斜杠命令 `/skill-forge` 等 | **无 command 能力** → 改为 Skill + description 触发 |
| 项目级 skill | `<repo>/.zcode/skills/` | `<repo>/.minimax/skills/` |
| 项目级 hooks | 默认待信任 | 要在 `设置 → 钩子 → 项目` 手动打开，改声明就重关 |
| 项目根标记 | `.git` / `.zcode` / `.agents` | `.git` / `.minimax` / `.agents` |

**两个设计层面的改动**（不是机械替换）：

1. **skill-forge 的主渠道从「用户级 AGENTS.md 常驻规则」换成「技能语义触发」。**
   MiniMax Code 只自动读**项目根**的 `AGENTS.md`，没有等价的用户级常驻规则入口。
   想让铁律常驻，把三条抄进项目根 `AGENTS.md` 即可。

2. **memory-loop 不做自动抓取。**
   早期版本（以及本仓 11-28 的第一版）是 Stop 钩子截「回复前 400 字」当候选。上游在 1.1.0 弃掉了这条路
   —— 自动抓取产出的九成以上是被截断的汇报开头，原始候选还会随公开仓进 git。本仓已同步：
   **候选由 agent 在收尾时用 `memory-add` 技能自己写**（一条事实一个文件，落在
   `<repo>/.agents/memory/inbox/`），`memory-loop` 技能按需蒸馏，钩子只剩 `SessionStart` 注入。
   `inbox/`、`candidates.jsonl`、`state.json` 都不入库（根 `.gitignore`），公开仓只提交蒸馏后的 `MEMORY.md`。

每个插件的 `README.md` 里有逐条差异表。

## 已知限制

- **钩子进程依赖 Node**（本机 v22.16.0 已验证）。MiniMax 不保证自带独立 Node 可执行文件，
  依赖 PATH 里的 `node`。
- **钩子配置在会话启动时快照** —— 装完 / 改完要开新会话。
- **fail-open 是刻意的**：配置读不到、JSON 坏、正则写错 → 一律放行，绝不把会话卡死。
  这不是安全边界，是防手滑。放行分两种，遥测里可区分：真放行记 `pass`，入口兜底记 `fail_open`
  并带错误摘要（`${PLUGIN_DATA}/telemetry.jsonl`）。
- **记忆候选质量取决于 agent 自己** —— 不再有自动抓取，写不写、写得准不准都由模型判断；
  蒸馏那一步仍然要做筛选。
- **`PreToolUse` 上的进程启动开销是真实成本** —— 一轮几十次工具调用会累积成秒级延迟。
  嫌慢可以把 `hooks.json` 里的 matcher 收窄成 `"bash|write|edit"` —— 但规则是按 `tool` 逐条声明的，
  收窄后针对其它工具（`task` / `web_fetch` / `read` 等）的规则会**静默失效**。
- **注入体积有硬上限**：project-guardrails 的 `context[]` 注入 ≤ 20000 字符、entrypoints 总 ≤ 6000、
  memory-loop 的 `MEMORY.md` ≤ 4000。宿主的 stdout 上限是 64 KiB、溢出即杀进程 —— 没有这些上限时
  一份很长的约定会让整块注入静默消失。
- **未做**：impeccable（上游 vendor，含二进制引擎）不在移植范围。
  上游的 `taste-skill` 已移出市场（`a127787`），本节原先对它的说明作废。
