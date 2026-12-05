# skill-forge（MiniMax Code 版）

让 agent **在多步任务后自动沉淀可复用 skill**，并在**用的时候顺手修好已有的 skill**。

移植自 `zcode-plugin/plugins/skill-forge`（ZCode 版，MIT）。本包是 MiniMax Code
本地插件（`.minimax-plugin/plugin.json`）。

## 它装了什么

```
plugins/skill-forge/
├── .minimax-plugin/plugin.json   插件清单
├── icon.png / icon-dark.png       默认 / 深色图标
├── skills/
│   ├── skill-forge/SKILL.md       三条铁律的主渠道：沉淀 + 用过复检 + 读到错就修
│   └── skill-audit/SKILL.md       体检 skill 库（只读诊断）
└── hooks/
    ├── hooks.json                 SessionStart(compact|clear) + Stop
    ├── session-skill-rules.mjs    压缩后重新注入三铁律
    ├── stop-skill-nudge.mjs       兜底：该沉淀却没沉淀时推一次
    └── lib/
        ├── io.mjs                 hook I/O（自带，不依赖用户目录）
        └── project.mjs            解析「本项目」的 skill 落点
```

## 三条铁律

1. **做完就沉淀** —— 走过 5+ 步试错 / 绕过非显然的坑 / 定下会重复用的口径 → 写**当前项目**的
   `.minimax/skills/<name>/SKILL.md`，不许问「要不要存」
2. **用过就复检** —— 本轮调用过 skill，收尾前回读一遍，发现过时命令/错工具名/缺步骤就同轮改
3. **读到错就修** —— 读 SKILL.md 发现错字或失效路径，当场改，不要只报告

三条**全部**写在 `skills/skill-forge/SKILL.md` 正文里（主渠道，按 description 语义触发）；
`session-skill-rules.mjs` 只在 compact / clear 之后把它们重新注入一遍。

## 与 ZCode 版的差异（重要）

| 项 | ZCode 版 | 本包（MiniMax） |
|---|---|---|
| 主渠道 | `~/.zcode/AGENTS.md` 里的常驻规则 | **skill-forge 技能本身**（每轮注入技能清单，按 description 语义触发） |
| 兜底 | Stop 钩子推一轮 | 同左（Stop → decision:block） |
| 压缩后补刀 | SessionStart(compact\|clear) | 同左 |
| skill 落点 | `<repo>/.zcode/skills/` | `<repo>/.minimax/skills/` |
| 项目根标记 | `.git` / `.zcode` / `.agents` | `.git` / `.minimax` / `.agents` |
| 命令入口 | 斜杠命令 `/skill-forge`、`/skill-audit` | **无斜杠命令**，改为技能 + description 触发 |
| 钩子超时 | `timeoutMs`（毫秒） | `timeout`（**秒**，1–10） |
| 节流状态 | `ZCODE_PLUGIN_DATA` | `PLUGIN_DATA`（宿主注入的可写目录） |

> MiniMax Code 没有等价的「用户级 AGENTS.md 常驻规则」机制（只自动读**项目根**的
> `AGENTS.md`），所以主渠道从「AGENTS.md 常驻」改成了「技能语义触发」。如果希望铁律
> 出现在项目根 `AGENTS.md` 里，把上面三条抄进去即可。

## 安装与验证

见仓库根 `README.md` 的「安装」与「验证」两节。

## 已知边界

- **Stop 钩子不做静默沉淀**：`decision:block` 会让模型多跑一整轮，用户要等、token 要烧。
  每 session 最多推 1 次（节流状态在 `PLUGIN_DATA/nudge-state.json`）。
- MiniMax 规定 `stop_hook_active=true` 时必须放行，否则一次 Stop 最多能把模型逼成连跑
  8 轮 —— 本包第 1 道闸就是为这条规则服务的。
- 钩子配置在**会话启动时快照**，运行中的会话不会热加载。
- 钩子进程依赖 **Node**（本机 v22 已验证）。
