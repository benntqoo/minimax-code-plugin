# NOTICE

本仓库的三个插件是 `zcode-plugin`（ZCode 插件市场）中同名插件的 **MiniMax Code 移植版**。

| 本包 | 上游来源 | 上游许可 |
|---|---|---|
| `plugins/skill-forge` | `D:\Code\zcode-plugin\plugins\skill-forge` | MIT |
| `plugins/memory-loop` | `D:\Code\zcode-plugin\plugins\memory-loop` | MIT |
| `plugins/project-guardrails` | `D:\Code\zcode-plugin\plugins\project-guardrails` | MIT |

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
- memory-loop：**上游候选生产者为「消费者」的两段式合并成一段** —— MiniMax 没有
  `~/.zcode/hooks/memory-candidates.jsonl` 这个上游，改为 Stop 钩子直接自产候选
- 遥测落点：`~/.zcode/hooks/plugin-telemetry.jsonl` → `${PLUGIN_DATA}/telemetry.jsonl`

上游与本移植均以 MIT 许可分发。
