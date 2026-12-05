# HANDOFF 账本冷层（已完成项投影）

追加型，一行一条。活表 `.agents/HANDOFF.md` 只放未完成项；
一项完成 = 追加到这里 + 从活表删除（活表里不留 `~~` 死行，可复查性由 git 与本文件兜底）。

| 完成日期 | 事项 | 证据 | 提交号 |
|---|---|---|---|
| 2026-12-06 | 宿主实测 project-guardrails 的 PreToolUse deny | 真实 bash 调用被拦且报错带 `[guardrails]` 前缀；钩子遥测记 `outcome=deny`；`node scripts/test-hooks.mjs`（2026-12-06）全绿 | a379436 |
