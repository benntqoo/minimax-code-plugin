# memory-loop（MiniMax Code 版）

闭合 **MiniMax Code 的记忆回路** —— 让「值得长期保留的事实」跟着仓库走：
agent 收尾时把事实写进候选收件箱，按需蒸馏成 `MEMORY.md`，新会话开场自动注入。

移植自 `zcode-plugin/plugins/memory-loop`（ZCode 版，MIT，1.1.0 语义）。
本包是 MiniMax Code 本地插件（`.minimax-plugin/plugin.json`）。

## 它装了什么

```
plugins/memory-loop/
├── .minimax-plugin/plugin.json   插件清单
├── icon.png / icon-dark.png       默认 / 深色图标
├── skills/
│   ├── memory-add/SKILL.md        收尾时写一条事实候选（手动/按需触发）
│   └── memory-loop/SKILL.md       把候选蒸馏进 MEMORY.md（手动触发）
└── hooks/
    ├── hooks.json                 只有 SessionStart（注入记忆）
    ├── recall-memory.mjs          SessionStart：注入 MEMORY.md + 待蒸馏条数 + 写入提示 + 插件根
    └── lib/
        ├── io.mjs                 hook I/O（自带，不依赖用户目录）
        ├── project.mjs            项目解析 + 记忆落点 + status/add/pending/clear-inbox CLI
        └── store.mjs              事实候选收件箱（一条事实一个文件 + 指纹去重）
```

## 三段式

| 阶段 | 谁做 | 做什么 |
|---|---|---|
| ① 产出 | `memory-add` 技能（手动） | 把一条值得长期保留的事实写进本项目 `inbox/<指纹>.json` |
| ② 蒸馏 | `memory-loop` 技能（手动） | 模型读候选 → 判断哪些值得长期保留 → 整理进 `MEMORY.md` → 清空收件箱 |
| ③ 注入 | `SessionStart` 钩子（自动） | 把 `MEMORY.md` 注入上下文 —— **这是唯一让记忆真正生效的一步** |

**没有 Stop 钩子，不做自动抓取。** 旧版在每轮结束时截「回复的前 400 字」当候选：
实测三个仓库 511 条候选里九成以上是被截断的汇报开头，头一批 274 条只蒸出 3 条事实。
候选必须由读得懂内容的一方来写 —— 那是 agent 自己。

## 与 ZCode 版的差异（关键）

| 项 | ZCode 版 | 本包（MiniMax） |
|---|---|---|
| 候选来源 | agent 收尾时用 `/memory-add` 写 | **同** —— 换成 `memory-add` 技能 |
| 命令入口 | 斜杠命令 `/memory-add`、`/memory-loop` | **无斜杠命令**（MiniMax 插件没有 command 能力）→ 改成两个技能 |
| 插件根来源 | 斜杠命令从安装注册表取 | **由 SessionStart 注入块给出**（`PLUGIN_ROOT` / `MINIMAX_PLUGIN_ROOT`） |
| 钩子 | 只有 `SessionStart`（`startup\|resume\|clear\|compact`） | 同，另加 `fork` |
| 记忆落点 | `<repo>/.agents/memory/` | 同左（`.agents` 可入库、跨 agent 共享） |
| 配置回退 | `.agents/guardrails.json` → `.zcode/guardrails.json` | `.agents/guardrails.json` → `.minimax/guardrails.json` |
| 钩子超时 | `timeoutMs`（毫秒） | `timeout`（**秒**，1–10） |

## 数据落点

全部在**项目内**，统一放在 `<repo>/.agents/memory/`：

```
<repo>/.agents/memory/
├── MEMORY.md          ② 的输出：蒸馏后的长期记忆（SessionStart 注入这个）
└── inbox/             ① 的输出：事实候选，一条一个文件（文件名 = 内容指纹，同文自动去重）
    └── <指纹>.json    {id, ts, type, fact, evidence?, files?}
```

仓库可用 `.agents/guardrails.json`（回退 `.minimax/guardrails.json`）的 `memory.dir` 覆盖目录
（仅收仓库内相对路径；绝对路径 / 盘符 / `..` 一律拒绝回退默认）：

```jsonc
{ "memory": { "dir": "docs/memory" } }
```

**入不入库**：

| 文件 | 私人仓库 | 公开仓库 |
|---|---|---|
| `MEMORY.md` | 提交 | 提交 —— 它就是你要公开的项目记忆 |
| `inbox/` | 建议提交：未蒸馏的事实换设备也在；一条一个文件，多台设备同时写也不会合并冲突 | **不要提交**：未复核的内容不进公开仓（把 `.agents/memory/inbox/` 加进 `.gitignore`） |

旧版的 `candidates.jsonl` 与 `state.json`（回复前 400 字的原始候选与游标）本版不再读写，
一并加进 `.gitignore`，免得被顺手提交。

## 命令行入口

两个技能都只调这个 CLI（路径只在钩子模块里定义，技能不自己拼）：

```bash
ML=<plugin>/hooks/lib/project.mjs
node "$ML" status                                   # {root, memoryDir, pending, memory}
node "$ML" add --type pitfall --evidence "abc1234" --fact "事实正文"
node "$ML" pending                                  # 每行一条待蒸馏候选
node "$ML" clear-inbox                              # 蒸馏完成后清空
```

任意子命令可加 `--cwd <路径>` 指定项目目录（缺省当前目录）。
类型：`convention`（口径 / 约定）· `pitfall`（坑，含根因）· `fact`（外部系统与环境事实）·
`preference`（用户偏好）· `pointer`（真值指针）。

## 路径注入说明

两个技能都要调用本插件的 CLI，而 CLI 的位置随安装路径而变。

**插件根路径在运行时由钩子给出**：`SessionStart` 的 `[memory-loop]` 注入块里带一行
`[memory-loop] 插件根（技能据此调用 CLI）：<路径>` —— 钩子进程拿得到 `PLUGIN_ROOT`，
在那里告诉模型一次即可。**这行无条件发**：本项目还没有记忆时技能照样要用。

这样做的两个好处：

- **安装后的包与源码仓逐字节一致** —— 没有"源码一份、安装一份"的双真源，也不会路径漂移。
- **可移植** —— 包里不含任何本机绝对路径，换机器、换数据目录、装到别人机器上都成立。

## 已知边界

- **候选质量取决于 agent 的判断**：`memory-add` 收成一句话事实，蒸馏那一步要真的做筛选，别照搬。
- **注入用 `SessionStart`，不用每轮事件** —— 后者每轮都跑，重复注入同一份记忆纯属烧上下文。
- **cwd 落在 home 时一律跳过** —— 否则「项目专属」会变成「全局」。
- **钩子读记忆或收件箱出错时整体 fail-open**（空输出 + exit 0，不阻塞会话）。
- 钩子配置在**会话启动时快照**，运行中的会话不会热加载。
- 钩子进程依赖 **Node**（本机 v22 已验证）。
