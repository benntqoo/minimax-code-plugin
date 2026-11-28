#!/usr/bin/env node
// 直调每个钩子脚本，用代表性 payload 断言输出 —— 不需要装插件、不需要开新会话。
//
// 覆盖：
//   skill-forge        Stop 推一轮 / stop_hook_active 时放行 / 无信号时放行 / compact 后重注入
//   memory-loop        Stop 自产候选 / 重复内容去重 / SessionStart 注入 MEMORY.md
//   project-guardrails PreToolUse deny / SessionStart 注入约定 / SessionStart 注入账本索引
//
// 用法：node scripts/test-hooks.mjs
// 退出码 0 = 全通过；1 = 有失败。
//
// 夹具落在 <repo>/.tmp/hooktests/ 下（已 gitignore），**故意不删** —— 便于失败后人工查看。

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const FIXTURES = join(REPO, ".tmp", "hooktests");
/** 每次运行一个唯一标记 —— 钩子的节流状态跨次运行保留，用它保证用例可重复执行。 */
const RUN_ID = String(process.pid) + "-" + Date.now();

const results = [];
const record = (name, ok, detail) => results.push({ name, ok, detail });

function write(file, content) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content, "utf-8");
}

/** 造一个假的项目根：带 .git 标记，让 findProjectRoot 认它。
 *  目录名带 RUN_ID —— 夹具刻意不删，不加唯一标记会让上次的残留状态污染本次断言。 */
function makeProject(name, files = {}) {
  const root = join(FIXTURES, `${name}-${RUN_ID}`);
  mkdirSync(join(root, ".git"), { recursive: true });
  for (const [rel, content] of Object.entries(files)) write(join(root, rel), content);
  return root;
}

/** 直调一个钩子脚本，返回 {status, stdout, stderr}。 */
function runHook(plugin, script, payload, cwd) {
  const pluginRoot = join(REPO, "plugins", plugin);
  const dataDir = join(FIXTURES, "_plugindata", plugin);
  mkdirSync(dataDir, { recursive: true });
  const res = spawnSync("node", [join(pluginRoot, "hooks", script)], {
    input: JSON.stringify(payload),
    encoding: "utf-8",
    cwd,
    env: {
      ...process.env,
      PLUGIN_ROOT: pluginRoot,
      MINIMAX_PLUGIN_ROOT: pluginRoot,
      PLUGIN_DATA: dataDir,
      MINIMAX_PROJECT_DIR: cwd,
      PLUGIN_TELEMETRY: "off",
    },
  });
  return { status: res.status, stdout: res.stdout ?? "", stderr: res.stderr ?? "" };
}

function parseOut(stdout) {
  try { return JSON.parse(stdout); } catch { return null; }
}

function check(name, fn) {
  try {
    const detail = fn();
    record(name, true, detail ?? "");
  } catch (e) {
    record(name, false, e?.message ?? String(e));
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

// ---------------------------------------------------------------------------
// skill-forge
// ---------------------------------------------------------------------------

const NUDGE_MSG =
  "已完成重构 src/core/loader.ts。注意：直接读文件在这里会踩坑，根因是没有用 buffer 读取，" +
  "必须用流式读取才不炸；另外空目录的判断也要一并处理掉，否则首次启动会抛异常。";

check("skill-forge / Stop 命中信号 → decision:block", () => {
  const root = makeProject("sf-nudge");
  const r = runHook("skill-forge", "stop-skill-nudge.mjs", {
    hook_event_name: "Stop",
    session_id: `s1-${RUN_ID}`,
    cwd: root,
    last_assistant_message: NUDGE_MSG,
  }, root);
  assert(r.status === 0, `退出码应为 0，实际 ${r.status}（stderr: ${r.stderr.slice(0, 300)}）`);
  const out = parseOut(r.stdout);
  assert(out, `stdout 应是 JSON，实际：${r.stdout.slice(0, 200)}`);
  assert(out.decision === "block", `decision 应为 block，实际 ${out.decision}`);
  assert(typeof out.reason === "string" && out.reason.includes("沉淀"), "reason 应说明要沉淀");
  return `reason ${out.reason.length} 字符`;
});

check("skill-forge / stop_hook_active=true → 放行", () => {
  const root = makeProject("sf-nudge-active");
  const r = runHook("skill-forge", "stop-skill-nudge.mjs", {
    hook_event_name: "Stop",
    session_id: "s2",
    cwd: root,
    stop_hook_active: true,
    last_assistant_message: NUDGE_MSG,
  }, root);
  assert(r.status === 0, `退出码应为 0，实际 ${r.status}`);
  assert(r.stdout.trim() === "", `不应有输出，实际：${r.stdout.slice(0, 200)}`);
  return "无输出";
});

check("skill-forge / 无信号 → 放行", () => {
  const root = makeProject("sf-nudge-quiet");
  const r = runHook("skill-forge", "stop-skill-nudge.mjs", {
    hook_event_name: "Stop",
    session_id: "s3",
    cwd: root,
    last_assistant_message: "好的，已经处理完毕了。",
  }, root);
  assert(r.status === 0, `退出码应为 0，实际 ${r.status}`);
  assert(r.stdout.trim() === "", `不应有输出，实际：${r.stdout.slice(0, 200)}`);
  return "无输出";
});

check("skill-forge / SessionStart(compact) → 重新注入三铁律", () => {
  const root = makeProject("sf-session");
  const r = runHook("skill-forge", "session-skill-rules.mjs", {
    hook_event_name: "SessionStart",
    session_id: "s4",
    cwd: root,
    source: "compact",
  }, root);
  const out = parseOut(r.stdout);
  assert(out, `stdout 应是 JSON，实际：${r.stdout.slice(0, 200)}`);
  assert(out.hookSpecificOutput?.hookEventName === "SessionStart", "hookEventName 应为 SessionStart");
  const ctx = out.hookSpecificOutput?.additionalContext ?? "";
  assert(ctx.includes("[skill-forge]"), "注入内容应带 [skill-forge] 前缀");
  assert(ctx.includes(".minimax/skills"), "注入内容应指向 .minimax/skills");
  return `注入 ${ctx.length} 字符`;
});

// ---------------------------------------------------------------------------
// memory-loop
// ---------------------------------------------------------------------------

const CANDIDATE_MSG = "已修复 src/components/Foo.tsx 的路径解析问题，根因是没有用 path.resolve，改完已配置完毕。";

check("memory-loop / Stop 命中信号 → 写出候选", () => {
  const root = makeProject("ml-candidate");
  const r = runHook("memory-loop", "collect-candidate.mjs", {
    hook_event_name: "Stop",
    session_id: "m1",
    cwd: root,
    last_assistant_message: CANDIDATE_MSG,
  }, root);
  assert(r.status === 0, `退出码应为 0，实际 ${r.status}（stderr: ${r.stderr.slice(0, 300)}）`);
  assert(r.stdout.trim() === "", "Stop 是纯副作用，不应有输出");
  const cand = join(root, ".agents", "memory", "candidates.jsonl");
  assert(existsSync(cand), `候选文件应被创建：${cand}`);
  const lines = readFileSync(cand, "utf-8").trim().split("\n").filter(Boolean);
  assert(lines.length === 1, `应有 1 条候选，实际 ${lines.length}`);
  const rec = JSON.parse(lines[0]);
  assert(rec.signals.includes("文件改动"), `signals 应含「文件改动」，实际 ${rec.signals}`);
  assert(rec.summary.length > 0, "summary 不应为空");
  return `1 条候选：${rec.signals}`;
});

check("memory-loop / 同一内容重复 → 去重不重复落盘", () => {
  const root = makeProject("ml-dedup");
  const payload = {
    hook_event_name: "Stop",
    session_id: "m2",
    cwd: root,
    last_assistant_message: CANDIDATE_MSG,
  };
  runHook("memory-loop", "collect-candidate.mjs", payload, root);
  runHook("memory-loop", "collect-candidate.mjs", { ...payload, session_id: "m3" }, root);
  const cand = join(root, ".agents", "memory", "candidates.jsonl");
  const lines = readFileSync(cand, "utf-8").trim().split("\n").filter(Boolean);
  assert(lines.length === 1, `去重后应仍是 1 条，实际 ${lines.length}`);
  return "去重生效";
});

check("memory-loop / SessionStart → 注入 MEMORY.md + 插件根", () => {
  const root = makeProject("ml-recall", {
    ".agents/memory/MEMORY.md": "<!-- memory-loop -->\n- 本项目用 pnpm，不用 npm\n",
  });
  const r = runHook("memory-loop", "recall-memory.mjs", {
    hook_event_name: "SessionStart",
    session_id: "m4",
    cwd: root,
    source: "startup",
  }, root);
  const out = parseOut(r.stdout);
  assert(out, `stdout 应是 JSON，实际：${r.stdout.slice(0, 200)}`);
  const ctx = out.hookSpecificOutput?.additionalContext ?? "";
  assert(ctx.includes("[memory-loop]"), "注入内容应带 [memory-loop] 前缀");
  assert(ctx.includes("pnpm"), "注入内容应含记忆正文");
  assert(ctx.includes("插件根"), "注入内容应含插件根路径（技能据此定位 CLI）");
  assert(ctx.includes("plugins"), "插件根应为插件安装目录");
  return `注入 ${ctx.length} 字符`;
});

check("memory-loop / project.mjs status 与 commit", () => {
  const root = makeProject("ml-cli", {
    ".agents/memory/candidates.jsonl": '{"signals":"决策","summary":"x"}\n',
  });
  const script = join(REPO, "plugins", "memory-loop", "hooks", "lib", "project.mjs");
  const s1 = spawnSync("node", [script, "status", root], { encoding: "utf-8" });
  assert(s1.status === 0, `status 退出码应为 0，实际 ${s1.status}`);
  const st = JSON.parse(s1.stdout);
  assert(st.candidates === 1 && st.distilled === 0 && st.pending === 1, `status 数值不对：${s1.stdout}`);
  assert(st.memoryDir.includes(".agents"), `memoryDir 应指向 .agents：${st.memoryDir}`);
  const s2 = spawnSync("node", [script, "commit", root], { encoding: "utf-8" });
  assert(s2.status === 0, `commit 退出码应为 0，实际 ${s2.status}`);
  const st2 = JSON.parse(s2.stdout);
  assert(st2.distilled === 1 && st2.pending === 0, `commit 后游标不对：${s2.stdout}`);
  return "status/commit 正常";
});

// ---------------------------------------------------------------------------
// project-guardrails
// ---------------------------------------------------------------------------

const GUARDRAILS = JSON.stringify({
  version: 1,
  context: ["本项目用 pnpm，不要用 npm"],
  rules: [
    { tool: "bash", pattern: "\\bnpm\\s+install\\b", action: "deny", reason: "本项目用 pnpm" },
  ],
}, null, 2);

check("project-guardrails / PreToolUse 命中规则 → deny", () => {
  const root = makeProject("pg-deny", { ".agents/guardrails.json": GUARDRAILS });
  const r = runHook("project-guardrails", "pretooluse-guard.mjs", {
    hook_event_name: "PreToolUse",
    session_id: "p1",
    cwd: root,
    tool_name: "bash",
    tool_input: { command: "npm install lodash" },
  }, root);
  const out = parseOut(r.stdout);
  assert(out, `stdout 应是 JSON，实际：${r.stdout.slice(0, 200)}`);
  const hso = out.hookSpecificOutput ?? {};
  assert(hso.hookEventName === "PreToolUse", "hookEventName 应为 PreToolUse");
  assert(hso.permissionDecision === "deny", `permissionDecision 应为 deny，实际 ${hso.permissionDecision}`);
  assert((hso.permissionDecisionReason ?? "").includes("pnpm"), "理由里应含规则原因");
  return "deny 生效";
});

check("project-guardrails / PreToolUse 未命中 → 放行", () => {
  const root = makeProject("pg-pass", { ".agents/guardrails.json": GUARDRAILS });
  const r = runHook("project-guardrails", "pretooluse-guard.mjs", {
    hook_event_name: "PreToolUse",
    session_id: "p2",
    cwd: root,
    tool_name: "bash",
    tool_input: { command: "pnpm install lodash" },
  }, root);
  assert(r.stdout.trim() === "", `不应有输出，实际：${r.stdout.slice(0, 200)}`);
  return "无输出";
});

check("project-guardrails / SessionStart → 注入项目约定", () => {
  const root = makeProject("pg-context", { ".agents/guardrails.json": GUARDRAILS });
  const r = runHook("project-guardrails", "session-rules.mjs", {
    hook_event_name: "SessionStart",
    session_id: "p3",
    cwd: root,
    source: "startup",
  }, root);
  const out = parseOut(r.stdout);
  assert(out, `stdout 应是 JSON，实际：${r.stdout.slice(0, 200)}`);
  const ctx = out.hookSpecificOutput?.additionalContext ?? "";
  assert(ctx.includes("[guardrails]"), "注入内容应带 [guardrails] 前缀");
  assert(ctx.includes("pnpm"), "注入内容应含约定正文");
  return `注入 ${ctx.length} 字符`;
});

check("project-guardrails / SessionStart → 注入账本索引（零配置）", () => {
  const handoff = [
    "# 交接",
    "",
    "## 剩余未完成与遗留事项",
    "",
    "| 状态 | 事项 | 说明 |",
    "|---|---|---|",
    "| 🔴 P1 修复登录接口 | 登录报错 | 见段 3 |",
    "| ✅ P2 已完成 | 某某 | ~~做完了~~ |",
    "",
  ].join("\n");
  const root = makeProject("pg-entrypoints", { ".agents/HANDOFF.md": handoff });
  const r = runHook("project-guardrails", "session-entrypoints.mjs", {
    hook_event_name: "SessionStart",
    session_id: "p4",
    cwd: root,
    source: "startup",
  }, root);
  const out = parseOut(r.stdout);
  assert(out, `stdout 应是 JSON，实际：${r.stdout.slice(0, 300)}`);
  const ctx = out.hookSpecificOutput?.additionalContext ?? "";
  assert(ctx.includes("[entrypoints]"), `注入内容应带 [entrypoints] 前缀，实际：${ctx.slice(0, 200)}`);
  assert(ctx.includes("P1 修复登录接口"), "索引里应出现未完成事项");
  assert(!ctx.includes("P2 已完成"), "完成行不应出现");
  return `注入 ${ctx.length} 字符`;
});

check("project-guardrails / 带 BOM 的配置文件也能生效", () => {
  const root = makeProject("pg-bom", {});
  // 模拟 PowerShell 5.1 的 `Set-Content -Encoding UTF8`：带 BOM
  write(join(root, ".agents", "guardrails.json"), "\uFEFF" + GUARDRAILS);
  const r = runHook("project-guardrails", "pretooluse-guard.mjs", {
    hook_event_name: "PreToolUse",
    session_id: "p5",
    cwd: root,
    tool_name: "bash",
    tool_input: { command: "npm install lodash" },
  }, root);
  const out = parseOut(r.stdout);
  assert(out, `stdout 应是 JSON，实际：${r.stdout.slice(0, 200)}`);
  assert(out.hookSpecificOutput?.permissionDecision === "deny",
    `BOM 文件应被正常解析并拦截，实际 ${JSON.stringify(out.hookSpecificOutput?.permissionDecision)}`);
  return "BOM 容错生效";
});

// ---------------------------------------------------------------------------
// 汇总
// ---------------------------------------------------------------------------

console.log("钩子直调测试\n" + "=".repeat(60));
let failed = 0;
for (const r of results) {
  if (!r.ok) failed++;
  console.log(`${r.ok ? "✓" : "✗"} ${r.name}${r.detail ? "  —— " + r.detail : ""}`);
}
console.log("=".repeat(60));
console.log(`${results.length - failed}/${results.length} 通过`);
if (failed) {
  console.log("\n失败详情：");
  for (const r of results.filter((x) => !x.ok)) console.log(`  ✗ ${r.name}\n    ${r.detail}`);
  process.exit(1);
}
