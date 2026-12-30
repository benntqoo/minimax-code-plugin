# NOTICE

本仓库的四个插件（三个机制插件与一个评审 subagent 插件）均移植自 `zcode-plugin`（ZCode 插件市场）的对应插件或子智能体定义，为 **MiniMax Code 移植版**。

| 本包 | 上游来源 | 上游许可 |
|---|---|---|
| `plugins/skill-forge` | `zcode-plugin/plugins/skill-forge` | MIT |
| `plugins/memory-loop` | `zcode-plugin/plugins/memory-loop` | MIT |
| `plugins/project-guardrails` | `zcode-plugin/plugins/project-guardrails` | MIT |
| `plugins/review-agents` | `zcode-plugin/subagents/standards-reviewer.md`、`spec-reviewer.md` | MIT |

上游作品：`zcode-plugin`，Copyright (c) 2026 Jrtou，MIT 许可。

## 移植中改动了什么

移植不是逐字节复制 —— 为适配 MiniMax Code 的插件与钩子契约，做了以下**功能性**改动，
逐条对应关系见每个插件的 `README.md`：

- 清单格式：`.zcode-plugin/plugin.json` → `.minimax-plugin/plugin.json`（MiniMax V1 契约）
- 钩子格式：`type:"process"` + `args[]` + `timeoutMs` → `type:"command"` + `commandWindows`
  + `timeout`（**秒**，1–10）
- 环境变量：`${ZCODE_PLUGIN_ROOT}` → `${PLUGIN_ROOT}`；`ZCODE_PLUGIN_DATA` → `PLUGIN_DATA`
- 工具名：ZCode 的 `Edit|Write` → MiniMax 原生小写 `edit|write`
- 命令入口：斜杠命令（`/skill-forge` 等）→ Skill（MiniMax 插件无 command 能力）
- 路径：`.zcode/skills` → `.minimax/skills`；`.zcode/guardrails.json` → `.minimax/guardrails.json`
- 项目根标记：`.zcode` → `.minimax`
- memory-loop：**不做自动抓取** —— 候选由 agent 收尾时用 `memory-add` 技能自己写（一条事实一个文件，
  落在 `<repo>/.agents/memory/inbox/`），`memory-loop` 技能按需蒸馏，钩子只剩 `SessionStart` 注入。
  这与上游 1.1.0（提交 `b74ab1d`）同语义；上游的两个斜杠命令在 MiniMax 侧换成两个技能。
  `inbox/`、`candidates.jsonl`、`state.json` 不入库（根 `.gitignore`）。
- 遥测落点：`~/.zcode/hooks/plugin-telemetry.jsonl` → `${PLUGIN_DATA}/telemetry.jsonl`

上游与本移植均以 MIT 许可分发。

## 上游基线与已同步内容

| 项 | 值 |
|---|---|
| 移植基线 | `zcode-plugin@2e32ca5`（2026-11-28） |
| 已同步到 | 上游 `64293b1`（2026-12-05）区间内与这三个插件有关的全部行为修复 |
| 未同步 | `scripts/skill-budget.mjs`（清单用量估算，常量绑 ZCode 宿主）；上游的 `tests/` 与 `test/entrypoints.test.sh`（断言已按需移植进 `scripts/test-hooks.mjs`） |

下一次比对漂移：`git -C <zcode-plugin> log --format='%h %ad %s' --date=short 2e32ca5..HEAD -- plugins/memory-loop plugins/project-guardrails plugins/skill-forge`
