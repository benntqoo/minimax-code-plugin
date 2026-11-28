# minimax-code-plugin

**MiniMax Code 的本地插件源码仓** —— 把 `D:\Code\zcode-plugin`（ZCode 插件市场）里的三个机制插件
移植成 MiniMax Code 的本地插件：安装一次，钩子直接派发，不需要逐仓库开信任。

| 插件 | 一句话 | 钩子 |
|---|---|---|
| [`skill-forge`](plugins/skill-forge) | 多步任务后自动把可复用做法沉淀成**项目级** skill，用的时候顺手修正已有 skill | `Stop` + `SessionStart(compact\|clear)` |
| [`memory-loop`](plugins/memory-loop) | 闭合记忆回路：Stop 自产候选 → 蒸馏成 `MEMORY.md` → 会话开场自动注入 | `Stop` + `SessionStart` |
| [`project-guardrails`](plugins/project-guardrails) | 项目级约定、工具规则、会话开场账本索引，由**用户级**插件代读 | `SessionStart` ×2 + `PreToolUse` |

三个插件各成一个独立包，可单独启停。

---

## 目录结构

```
D:\Code\minimax-code-plugin\
├── plugins/
│   ├── skill-forge/            每个插件是一个独立包
│   │   ├── .minimax-plugin/plugin.json
│   │   ├── icon.png / icon-dark.png
│   │   ├── skills/<name>/SKILL.md
│   │   ├── hooks/hooks.json + *.mjs
│   │   └── README.md           该插件的移植说明与差异表
│   ├── memory-loop/
│   └── project-guardrails/
├── scripts/
│   ├── validate.mjs            静态校验（清单/JSON/图标/包体/脚本语法）
│   ├── test-hooks.mjs          钩子直调用例（12 项断言）
│   └── install.ps1             校验 → 复制到数据目录 → 注入绝对路径 → 复校
├── NOTICE.md                   上游归属与移植改动清单
└── LICENSE                     MIT
```

## 安装

```powershell
powershell -ExecutionPolicy Bypass -File scripts\install.ps1
```

默认装到 `D:\IDE\MinimaxCode\,minimax\.minimax\plugins\<name>\`；别的数据目录用
`-DataDir 'D:\other\.minimax'`。

脚本做四件事：

1. 跑 `scripts/validate.mjs` —— **静态校验不过就不装**
2. 复制到 `<DataDir>/plugins/<name>/`（目标已存在且是同名插件才覆盖，否则停下来问）
3. 把 `SKILL.md` 里的 `__MINIMAX_PLUGIN_ROOT__` 替换成安装后的**绝对路径**
   （部署配置属于安装步骤；源码仓保留占位符，路径只有一份真源）
4. 对装出来的包再校验一次

**装完还要做两件事：**

- MiniMax Code 会**自动扫描**本地插件 —— 在 `Settings → Plugins → Local` 确认三个插件都出现、
  没有扫描诊断。
- **开新会话** —— 钩子配置在会话启动时快照，运行中的会话不会热加载。

## 验证

```powershell
node scripts\validate.mjs      # 静态校验：清单/JSON/图标/包体上限/脚本语法
node scripts\test-hooks.mjs    # 钩子直调：12 项断言，不需要装插件、不需要开新会话
```

装好之后的端到端验证：

1. 开新会话，看会话顶部有没有 `[guardrails]` / `[entrypoints]` / `[memory-loop]` 前缀的注入块
   （有账本载体或已蒸馏记忆的项目才有）。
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

2. **memory-loop 的两段式合并成一段。**
   ZCode 版是**消费者** —— 上游用户级 `stop-memory.js` 往一个全局 jsonl 只写不读，本插件再按
   `cwd` 分流。MiniMax 没有这个上游，于是改为 **Stop 钩子直接自产候选、直接写进当前项目**：
   全局 jsonl 与「消费游标」都不再需要。

每个插件的 `README.md` 里有逐条差异表。

## 已知限制

- **钩子进程依赖 Node**（本机 v22.16.0 已验证）。MiniMax 不保证自带独立 Node 可执行文件，
  依赖 PATH 里的 `node`。
- **钩子配置在会话启动时快照** —— 装完 / 改完要开新会话。
- **fail-open 是刻意的**：配置读不到、JSON 坏、正则写错 → 一律放行，绝不把会话卡死。
  这不是安全边界，是防手滑。
- **记忆候选质量取决于启发式** —— 命中条件较宽松，`candidates.jsonl` 里会有不少该丢的条目，
  蒸馏那一步要做筛选。
- **`PreToolUse` 上的进程启动开销是真实成本** —— 一轮几十次工具调用会累积成秒级延迟。
  嫌慢就把 `hooks.json` 里的 matcher 收窄成 `"bash|write|edit"`。
- **未做**：taste-skill（1636 文件 / 34.9 MiB，超 MiniMax 的 1024 文件上限；Stop 闸门要 600 秒，
  超 10 秒上限）与 impeccable（上游 vendor，含二进制引擎）不在本次移植范围。
