# memory-loop（MiniMax Code 版）

闭合 **MiniMax Code 的记忆回路** —— 把每轮产生的「记忆候选」变成会话开始时真的会被读到的长期记忆。

移植自 `D:\Code\zcode-plugin\plugins\memory-loop`（ZCode 版，MIT）。本包是 MiniMax Code
本地插件（`.minimax-plugin/plugin.json`）。

## 它装了什么

```
plugins/memory-loop/
├── .minimax-plugin/plugin.json   插件清单
├── icon.png / icon-dark.png       默认 / 深色图标
├── skills/
│   └── memory-loop/SKILL.md       把候选蒸馏进 MEMORY.md（手动触发）
└── hooks/
    ├── hooks.json                 Stop（自产候选）+ SessionStart（注入记忆）
    ├── collect-candidate.mjs      Stop：启发式判断 → 写本项目 candidates.jsonl
    ├── recall-memory.mjs          SessionStart：注入 MEMORY.md + 未蒸馏提示
    └── lib/
        ├── io.mjs                 hook I/O（自带，不依赖用户目录）
        ├── project.mjs            项目解析 + 记忆落点 + status/commit CLI
        └── store.mjs              候选读写与内容指纹去重
```

## 三段式

| 阶段 | 谁做 | 做什么 |
|---|---|---|
| ① 产出 | `Stop` 钩子（自动） | 命中「文件改动 / 决策」信号且带具体路径 → 写一条候选到本项目 `candidates.jsonl`，按内容指纹去重 |
| ② 蒸馏 | `memory-loop` 技能（手动） | 模型读候选 → 判断哪些值得长期保留 → 整理进 `MEMORY.md` |
| ③ 注入 | `SessionStart` 钩子（自动） | 把 `MEMORY.md` 注入上下文 —— **这是唯一让记忆真正生效的一步** |

② 之所以是手动的：脚本没法判断「这条值不值得记」。把语义判断写死成启发式，只会产出噪音。

## 与 ZCode 版的差异（关键）

| 项 | ZCode 版 | 本包（MiniMax） |
|---|---|---|
| 候选来源 | 上游用户级 `stop-memory.js` 写全局 jsonl，本插件做**分流** | **本插件的 Stop 钩子直接自产**，候选落点即项目 |
| 全局 jsonl | 有（`~/.zcode/hooks/memory-candidates.jsonl`） | **没有** —— MiniMax 没有对应上游，合并成一段 |
| 消费游标 | `ingest-state.json`（插件数据目录） | **不需要** —— 候选本来就按项目分 |
| 记忆落点 | `<repo>/.agents/memory/` | 同左（`.agents` 可入库、跨 agent 共享） |
| 配置回退 | `.agents/guardrails.json` → `.zcode/guardrails.json` | `.agents/guardrails.json` → `.minimax/guardrails.json` |
| 命令入口 | 斜杠命令 `/memory-loop` | **无斜杠命令**，改为技能 + description 触发 |
| 钩子超时 | `timeoutMs`（毫秒） | `timeout`（**秒**，1–10） |

## 数据落点

全部在**项目内**，统一放在 `<repo>/.agents/memory/`（整目录入 git 随仓库同步）：

```
<repo>/.agents/memory/
├── candidates.jsonl   ① 的输出：本项目的候选（内容指纹去重后）
├── MEMORY.md          ② 的输出：蒸馏后的长期记忆（SessionStart 注入这个）
└── state.json         蒸馏游标 {"distilled": N} —— SessionStart 用它决定要不要提示
```

仓库可用 `.agents/guardrails.json`（回退 `.minimax/guardrails.json`）的 `memory.dir` 覆盖目录
（仅收仓库内相对路径；绝对路径 / 盘符 / `..` 一律拒绝回退默认）：

```jsonc
{ "memory": { "dir": "docs/memory" } }
```

## 路径注入说明

蒸馏技能要调用本插件的 CLI（`hooks/lib/project.mjs status|commit`），而 CLI 的位置随安装路径而变。

**插件根路径在运行时由钩子给出**：`SessionStart` 的 `[memory-loop]` 注入块里带一行
`[memory-loop] 插件根（蒸馏技能据此调用 CLI）：<路径>` —— 钩子进程拿得到 `PLUGIN_ROOT`，
在那里告诉模型一次即可。

这样做的两个好处：

- **安装后的包与源码仓逐字节一致** —— 没有"源码一份、安装一份"的双真源，也不会路径漂移。
- **可移植** —— 包里不含任何本机绝对路径，换机器、换数据目录、装到别人机器上都成立。

## 已知边界

- **候选质量取决于启发式**：命中条件较宽松，`candidates.jsonl` 里会有不少本该丢掉的条目。
  蒸馏那一步要真的做筛选，别照搬。
- **Stop 钩子纯副作用**：不在 Stop 上注入任何上下文，避免干扰模型对当轮回复的收尾。
- **cwd 落在 home 时一律跳过** —— 否则「项目专属」会变成「全局」。
- 钩子配置在**会话启动时快照**，运行中的会话不会热加载。
- 钩子进程依赖 **Node**（本机 v22 已验证）。
