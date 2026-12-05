---
name: hook-host-verify
description: 当要在宿主里确认一条 guardrails 规则或一个钩子真的生效时使用 —— 用户说「实测一下 deny 有没有生效」「改完规则验证一下」「宿主实测 PreToolUse」「为什么规则没拦住」。覆盖已装副本与源码一致性比对、真实工具调用、判定真伪三件套、无害边界探针，以及自测自拦与 Windows 后缀变体两个坑。配置本身怎么写见 guardrails 技能。
---

# 钩子宿主实测（PreToolUse deny）

## 为什么需要它

`node scripts/test-hooks.mjs` 是**直调**钩子脚本（自己喂 payload、用自己的夹具配置），
只证明钩子逻辑对：它**不读**本仓的 `.agents/guardrails.json`，也**不经过宿主派发**。
规则改完到底生效没有，只能在宿主里用**真实工具调用**验。

## 步骤

1. **前置：已装副本 vs 仓库源码。** 逐文件 SHA256 比对 `plugins/<name>/` 与 `<DataDir>/plugins/<name>/`。
   不一致时宿主实测只代表**已装副本**，不代表源码 —— 这时别急着下结论。
2. **配置自检。** JSON 可解析、无 BOM、`git check-ignore -v <路径>` 无输出。
3. **对照组先发。** 一条**不命中**的真实工具调用必须正常放行 —— 否则你分不清后面那次是规则拦的，
   还是安全策略 / 环境问题。
4. **目标调用。** 发一条**真实**工具调用（不是管道喂 payload）。命中时应被拦下。
5. **判定真伪，三件套缺一不可：**
   - 报错里带 `[guardrails]` 前缀（钩子自己写的理由串，安全策略不会带）；
   - 遥测 `<DataDir>/v2/plugin-data/hooks/<plugin>/telemetry.jsonl` 末尾出现
     `event:"PreToolUse", outcome:"deny"`；
   - 对照组放行。
6. **边界探针。** 用 `echo <被禁字符串>` 这类**无害**命令探漏拦与误伤 —— 漏拦时它只打印，不产生副作用：
   - 别名与变体：`npm i` / `npm add`，以及 Windows 的 `npm.cmd` / `npm.ps1`；
   - 词边界：`npm installation` 不该命中；
   - 相似工具名：`pnpm install` 不该命中（`\bnpm` 前面是字母时不成立）；
   - 非目标工具：把同一字符串放进别的工具（如 `grep` 的 `pattern`）应放行 —— 规则按 `tool` 逐条声明。
7. **副作用检查。** 确认没生成 `package-lock.json` / `node_modules` 之类产物；首次实测给命令加 `--dry-run`。

## 两个坑

- **自测自拦。** 规则匹配的是 `tool_input.command` 的**全文**，所以连你写的验证命令本身，
  只要文本里含被禁字符串就会被自己的规则 deny。想用管道喂 payload 验证时必须拼接字符串避开字面量；
  最省事的做法就是直接发真实命令，看报错里有没有 `[guardrails]`。
- **Windows 上的漏拦有固定形态。** pattern 只写 `npm` 时，`npm.cmd install` 会**真的执行 npm**。
  写规则时把可执行后缀变体一起考虑（本次修法：`\bnpm(\.cmd|\.ps1)?\s+(install|i|add)\b`）。

## 收尾

规则确认生效后，按 doc-protocol 第四节把对应待办**移出**活表：
追加一行到 `.agents/archive/<name>-ledger-<YYYY-MM>.md` + 从 `.agents/HANDOFF.md` 活表删除该行，
**不留 `~~` 死行**；归档行注提交号（尚未提交时先留 `—`，提交后回填）。
改完跑一次 `session-entrypoints.mjs` 确认开场投影里那一行真的消失了。
