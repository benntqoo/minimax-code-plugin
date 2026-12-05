#!/usr/bin/env node
// 直调每个钩子脚本 / CLI，用代表性 payload 断言输出 —— 不需要装插件、不需要开新会话。
//
// 覆盖：
//   skill-forge        Stop 推一轮 / stop_hook_active 时放行 / 无信号时放行 / 闸 3 两条（只提到
//                       技能路径仍推 / 路径附近有写入动词放行）/ compact 后重注入 /
//                       同 session 第二次节流放行
//   memory-loop        add 写候选 / 同文重复不覆盖 / SessionStart 注入（MEMORY.md + 插件根 +
//                       memory-add 提示）/ 空项目仍注入插件根 / CLI status→pending→clear-inbox /
//                       CLI 不给 --cwd 时按 MINIMAX_PROJECT_DIR 解析项目
//   project-guardrails PreToolUse deny / 未命中放行 / SessionStart 注入约定 / 注入账本索引 /
//                       BOM 容错 / 逐字段匹配三条 / context 超长截断
//   io 库              emitFailOpen 的空输出 + exit 0 + fail_open 遥测；emitPass(reason) 的
//                       放行原因；遥测 plugin 字段取 PLUGIN_DATA 目录名；六个入口的顶层 catch 接线
//   脚本层             contract-check 对本仓全绿 / 指错目录不再假绿
//
// 用法：node scripts/test-hooks.mjs
// 退出码 0 = 全通过；1 = 有失败。
//
// 夹具落在 <repo>/.tmp/hooktests/ 下（已 gitignore），**故意不删** —— 便于失败后人工查看。

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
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

/** 直调一个钩子脚本，返回 {status, stdout, stderr, dataDir}。 */
function runHook(plugin, script, payload, cwd, opts = {}) {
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
      // 遥测默认关掉（测试不该往数据目录堆日志）；要断言遥测的用例显式打开。
      // CI 置空串：io 库在 CI 下会跳过遥测，而这里是本地直调。
      PLUGIN_TELEMETRY: opts.telemetry ? "on" : "off",
      CI: "",
    },
  });
  return { status: res.status, stdout: res.stdout ?? "", stderr: res.stderr ?? "", dataDir };
}

/** 读某个插件数据目录里遥测的最后一行；没有就 null。 */
function lastTelemetry(dataDir) {
  const f = join(dataDir, "telemetry.jsonl");
  if (!existsSync(f)) return null;
  const lines = readFileSync(f, "utf-8").trim().split("\n").filter(Boolean);
  if (!lines.length) return null;
  try {
    return JSON.parse(lines[lines.length - 1]);
  } catch {
    return null;
  }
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

// 闸 3 的两条：只「提到」技能路径不该抑制提醒；路径附近有写入动词才算已经在沉淀。
// 两条消息只在写入动词上不同 —— 第二条放行才能归因到闸 3，而不是 no_signal。
const MENTION_ONLY_MSG = NUDGE_MSG + " 顺带核对过 skills/demo/SKILL.md 与 .minimax/skills 目录，没有改动。";
const WRITING_MSG = NUDGE_MSG + " 已写入 skills/demo/SKILL.md，沉淀到 .minimax/skills/demo/。";

check("skill-forge / 只提到技能路径、无写入动词 → 仍推 block", () => {
  const root = makeProject("sf-mention-only");
  const r = runHook("skill-forge", "stop-skill-nudge.mjs", {
    hook_event_name: "Stop",
    session_id: `mention-${RUN_ID}`,
    cwd: root,
    last_assistant_message: MENTION_ONLY_MSG,
  }, root);
  assert(parseOut(r.stdout)?.decision === "block", `应仍推 block，实际：${r.stdout.slice(0, 200)}`);
  return "列读过的技能路径不再抑制提醒";
});

check("skill-forge / 路径附近有写入动词 → 放行（already_writing_skill）", () => {
  const root = makeProject("sf-writing");
  const r = runHook("skill-forge", "stop-skill-nudge.mjs", {
    hook_event_name: "Stop",
    session_id: `writing-${RUN_ID}`,
    cwd: root,
    last_assistant_message: WRITING_MSG,
  }, root, { telemetry: true });
  assert(r.status === 0, `退出码应为 0，实际 ${r.status}`);
  assert(r.stdout.trim() === "", `应放行，实际：${r.stdout.slice(0, 200)}`);
  const t = lastTelemetry(r.dataDir);
  assert(
    t?.outcome === "pass" && t?.reason === "already_writing_skill",
    `遥测应记 already_writing_skill，实际：${JSON.stringify(t)}`,
  );
  return "写入动词命中 → 闸 3 放行";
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

const ML_CLI = join(REPO, "plugins", "memory-loop", "hooks", "lib", "project.mjs");

/** 调 memory-loop 的 CLI 子命令；args 里必须显式带 --cwd（上游去掉了第二个位置参数）。 */
function runMlCli(args, cwd) {
  const res = spawnSync("node", [ML_CLI, ...args, "--cwd", cwd], { encoding: "utf-8", cwd });
  return { status: res.status, stdout: res.stdout ?? "", stderr: res.stderr ?? "" };
}

check("memory-loop / add 写入一条事实候选 → 收件箱 1 个文件", () => {
  const root = makeProject("ml-add", {});
  const r = runMlCli(["add", "--type", "pitfall", "--fact", "Windows 上 PowerShell 5.1 读无 BOM 的中文路径会乱码"], root);
  assert(r.status === 0, `add 退出码应为 0，实际 ${r.status}（stderr: ${r.stderr.slice(0, 300)}）`);
  const out = JSON.parse(r.stdout);
  assert(out.added === true, `added 应为 true，实际 ${JSON.stringify(out)}`);
  assert(out.pending === 1, `pending 应为 1，实际 ${out.pending}`);
  const inbox = join(root, ".agents", "memory", "inbox");
  const files = readdirSync(inbox).filter((f) => f.endsWith(".json"));
  assert(files.length === 1, `收件箱应有 1 个候选文件，实际 ${files.length}`);
  const rec = JSON.parse(readFileSync(join(inbox, files[0]), "utf-8"));
  assert(rec.type === "pitfall" && rec.fact.includes("PowerShell"), `记录内容不对：${JSON.stringify(rec)}`);
  assert(!existsSync(join(root, ".agents", "memory", "candidates.jsonl")), "旧版 candidates.jsonl 不应再出现");
  return `1 条候选：${rec.type}`;
});

check("memory-loop / 同文重复 add → duplicate 且不覆盖原记录", () => {
  const root = makeProject("ml-dedup", {});
  const args = ["add", "--type", "pitfall", "--fact", "同一条事实写两次不该覆盖"];
  const first = JSON.parse(runMlCli(args, root).stdout);
  assert(first.added === true, "第一次应 added");
  const inbox = join(root, ".agents", "memory", "inbox");
  const file = join(inbox, readdirSync(inbox).find((f) => f.endsWith(".json")));
  const before = readFileSync(file, "utf-8");
  const second = JSON.parse(runMlCli(args, root).stdout);
  assert(second.duplicate === true && second.added === false, `第二次应是 duplicate 且不写：${JSON.stringify(second)}`);
  assert(second.pending === 1, `pending 应仍是 1，实际 ${second.pending}`);
  assert(readFileSync(file, "utf-8") === before, "原记录（时间戳等）不应被覆盖");
  return "去重不丢信息";
});

check("memory-loop / SessionStart → 注入 MEMORY.md + 插件根 + memory-add 提示", () => {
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
  assert(ctx.includes("memory-add"), "应提示用 memory-add 技能写事实");
  assert(!ctx.includes("/memory-add"), "MiniMax 无 command 能力，不应出现斜杠命令写法");
  return `注入 ${ctx.length} 字符`;
});

check("memory-loop / 空项目（无记忆无候选）→ 仍注入插件根", () => {
  const root = makeProject("ml-empty", {});
  const r = runHook("memory-loop", "recall-memory.mjs", {
    hook_event_name: "SessionStart",
    session_id: "m5",
    cwd: root,
    source: "startup",
  }, root);
  const out = parseOut(r.stdout);
  assert(out, `空项目也应输出注入块，实际：${r.stdout.slice(0, 200)}`);
  const ctx = out.hookSpecificOutput?.additionalContext ?? "";
  assert(ctx.includes("插件根"), "无记忆时也必须给插件根，否则技能找不到 CLI");
  assert(ctx.includes("memory-add"), "无记忆时也要提示怎样新增事实");
  return `注入 ${ctx.length} 字符`;
});

check("memory-loop / CLI 不给 --cwd 时按 MINIMAX_PROJECT_DIR 解析项目", () => {
  const root = makeProject("ml-hostdir", {});
  const other = makeProject("ml-otherdir", {});
  // 进程 cwd 故意指向**另一个**项目：不许回退到 process.cwd()。
  const res = spawnSync("node", [ML_CLI, "status"], {
    encoding: "utf-8",
    cwd: other,
    env: { ...process.env, MINIMAX_PROJECT_DIR: root },
  });
  const out = JSON.parse(res.stdout || "{}");
  assert(!out.error, `status 不应报错：${res.stdout}`);
  const got = String(out.root ?? "").replace(/\\/g, "/");
  const want = root.replace(/\\/g, "/");
  assert(got === want, `root 应为 MINIMAX_PROJECT_DIR 指向的项目\n  实际 ${got}\n  期望 ${want}`);
  return `root 落在 MINIMAX_PROJECT_DIR（进程 cwd 是另一个项目）`;
});

check("memory-loop / CLI status → pending → clear-inbox", () => {
  const root = makeProject("ml-cli", {});
  const s0 = runMlCli(["status"], root);
  assert(s0.status === 0, `status 退出码应为 0，实际 ${s0.status}`);
  const st = JSON.parse(s0.stdout);
  assert(st.pending === 0, `初始 pending 应为 0，实际 ${st.pending}`);
  assert(st.memory && st.memory.exists === false, `memory 应报不存在：${s0.stdout}`);
  assert(st.memoryDir.includes(".agents"), `memoryDir 应指向 .agents：${st.memoryDir}`);

  runMlCli(["add", "--type", "fact", "--fact", "构建产物在 dist/ 下"], root);
  const s1 = JSON.parse(runMlCli(["status"], root).stdout);
  assert(s1.pending === 1, `add 后 pending 应为 1，实际 ${s1.pending}`);

  const p = runMlCli(["pending"], root);
  assert(p.status === 0, `pending 退出码应为 0，实际 ${p.status}`);
  const lines = p.stdout.trim().split("\n").filter(Boolean);
  assert(lines.length === 1, `pending 应每行一条，实际 ${lines.length} 行`);
  assert(JSON.parse(lines[0]).fact.includes("dist/"), "pending 内容不对");

  const c = JSON.parse(runMlCli(["clear-inbox"], root).stdout);
  assert(c.cleared === 1 && c.pending === 0, `clear-inbox 应清 1 条：${JSON.stringify(c)}`);
  assert(!existsSync(join(root, ".agents", "memory", "inbox")), "清空后收件箱目录应被删掉");
  return "status/pending/clear-inbox 正常";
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
// 逐字段匹配（规则正则对 tool_input 的每个字段各试一次，不再拼成一整段）
// ---------------------------------------------------------------------------

const ENV_RULE = JSON.stringify({
  version: 1,
  context: [],
  rules: [{ tool: "write", pattern: "\\.env$", action: "ask", reason: "确认：这是要写 .env 吗？" }],
}, null, 2);

check("project-guardrails / 逐字段：带 content 的写入，\\.env$ 仍命中", () => {
  const root = makeProject("pg-perfield-env", { ".agents/guardrails.json": ENV_RULE });
  const r = runHook("project-guardrails", "pretooluse-guard.mjs", {
    hook_event_name: "PreToolUse",
    session_id: "pf1",
    cwd: root,
    tool_name: "write",
    // content 排在 file_path 之后 —— 旧的「拼成一整段」实现里 $ 只锚在整段结尾，这条永不命中
    tool_input: { file_path: "app/.env", content: "TOKEN=abc" },
  }, root);
  const out = parseOut(r.stdout);
  assert(out, `stdout 应是 JSON，实际：${r.stdout.slice(0, 200)}`);
  assert(out.hookSpecificOutput?.permissionDecision === "ask",
    `应命中 ask，实际 ${JSON.stringify(out.hookSpecificOutput?.permissionDecision)}`);
  return "file_path 字段单独命中";
});

check("project-guardrails / 逐字段：^ 锚在每个字段自己的开头", () => {
  const root = makeProject("pg-perfield-anchor", {
    ".agents/guardrails.json": JSON.stringify({
      version: 1,
      context: [],
      rules: [{ tool: "write", pattern: "^npm install", action: "ask", reason: "锚点测试" }],
    }),
  });
  const r = runHook("project-guardrails", "pretooluse-guard.mjs", {
    hook_event_name: "PreToolUse",
    session_id: "pf2",
    cwd: root,
    tool_name: "write",
    // 命中项在第二个字段 —— 旧的拼接实现里 ^ 只锚在整段开头，这条不命中
    tool_input: { file_path: "notes.md", description: "npm install lodash" },
  }, root);
  const out = parseOut(r.stdout);
  assert(out, `stdout 应是 JSON，实际：${r.stdout.slice(0, 200)}`);
  assert(out.hookSpecificOutput?.permissionDecision === "ask",
    `第二个字段也应参与匹配，实际 ${JSON.stringify(out.hookSpecificOutput?.permissionDecision)}`);
  return "description 字段单独命中";
});

check("project-guardrails / 逐字段：横跨两个字段的模式不再命中", () => {
  const root = makeProject("pg-perfield-span", {
    ".agents/guardrails.json": JSON.stringify({
      version: 1,
      context: [],
      rules: [{ tool: "bash", pattern: "ls\\nrm -rf", action: "deny", reason: "跨字段" }],
    }),
  });
  const r = runHook("project-guardrails", "pretooluse-guard.mjs", {
    hook_event_name: "PreToolUse",
    session_id: "pf3",
    cwd: root,
    tool_name: "bash",
    tool_input: { command: "ls", description: "rm -rf" },
  }, root);
  assert(r.stdout.trim() === "", `跨字段模式不该命中，实际：${r.stdout.slice(0, 200)}`);
  return "跨字段模式已失效（预期行为）";
});

// ---------------------------------------------------------------------------
// 入口顶层兜底：库函数抛错 → 空输出 + exit 0，遥测记 fail_open
//
// 为什么不做「故障注入后跑入口」：入口对入参做了防御（`resolveProject` 把 cwd 强转成字符串、
// `matchFields` / `evaluate` 各自吞掉异常），从 payload 侧构造不出确定性的抛错。上游用
// `--import` 预载补丁注入故障；这里改成两条更稳的断言：
//   ① 机制单测 —— 直接调 `emitFailOpen`，断言空输出 + exit 0 + 遥测 fail_open 带错误摘要；
//   ② 接线结构断言 —— 每个入口的顶层 catch 必须调 `emitFailOpen(err)`，不能退回 `emitPass()`。
// ---------------------------------------------------------------------------

/** 在独立进程里 import 某个插件的 io.mjs 并执行一段代码（用于 io 库单测）。 */
function runIoUnit(plugin, body) {
  const ioPath = join(REPO, "plugins", plugin, "hooks", "lib", "io.mjs");
  const dataDir = join(FIXTURES, "_plugindata", plugin);
  mkdirSync(dataDir, { recursive: true });
  const code = [
    'import { pathToFileURL } from "node:url";',
    `const m = await import(pathToFileURL(${JSON.stringify(ioPath)}).href);`,
    body,
  ].join("\n");
  const res = spawnSync("node", ["--input-type=module", "-e", code], {
    encoding: "utf-8",
    cwd: REPO,
    env: { ...process.env, PLUGIN_DATA: dataDir, PLUGIN_TELEMETRY: "on", CI: "" },
  });
  return { status: res.status, stdout: res.stdout ?? "", stderr: res.stderr ?? "", dataDir };
}

check("io / emitFailOpen → 空输出 + exit 0 + 遥测 fail_open 带错误摘要", () => {
  const r = runIoUnit("project-guardrails", 'm.emitFailOpen(new TypeError("boom"));');
  assert(r.status === 0, `退出码应为 0，实际 ${r.status}（stderr: ${r.stderr.slice(0, 300)}）`);
  assert(r.stdout.trim() === "", `兜底放行不应有输出，实际：${r.stdout.slice(0, 200)}`);
  const t = lastTelemetry(r.dataDir);
  assert(t, "应写出一行遥测");
  assert(t.outcome === "fail_open", `outcome 应为 fail_open，实际 ${JSON.stringify(t.outcome)}`);
  assert(typeof t.error === "string" && t.error.includes("boom"),
    `错误摘要应含原始消息，实际 ${JSON.stringify(t.error)}`);
  assert(t.error.length <= 300, `错误摘要应 ≤ 300 字符，实际 ${t.error.length}`);
  return `fail_open：${t.error.slice(0, 60)}`;
});

check("io / emitPass(reason) → 遥测记下放行原因", () => {
  const r = runIoUnit("project-guardrails", 'm.emitPass("no_signal");');
  assert(r.status === 0, `退出码应为 0，实际 ${r.status}（stderr: ${r.stderr.slice(0, 300)}）`);
  assert(r.stdout.trim() === "", `放行不应有输出，实际：${r.stdout.slice(0, 200)}`);
  const t = lastTelemetry(r.dataDir);
  assert(t && t.outcome === "pass", `outcome 应为 pass，实际 ${JSON.stringify(t)}`);
  assert(t.reason === "no_signal", `reason 应为 no_signal，实际 ${JSON.stringify(t.reason)}`);
  return `pass：${t.reason}`;
});

check("io / 遥测 plugin 字段取 PLUGIN_DATA 目录名（不是哈希目录名）", () => {
  const r = runIoUnit("memory-loop", 'm.emitPass("probe");');
  const t = lastTelemetry(r.dataDir);
  assert(t, "应写出一行遥测");
  // 运行时插件根是 plugin-hook-cache/sha256-tree-v1-<hash>，按模块路径上溯会得到哈希；
  // 真实运行时 PLUGIN_DATA 是 plugin-data/hooks/<插件名>/，目录名才是插件名。
  assert(t.plugin === "memory-loop", `plugin 应为 memory-loop，实际 ${JSON.stringify(t.plugin)}`);
  assert(!String(t.plugin).startsWith("sha256"), `plugin 不应是哈希目录名：${t.plugin}`);
  return `plugin=${t.plugin}`;
});

const ENTRY_SCRIPTS = [
  ["project-guardrails", "pretooluse-guard.mjs"],
  ["project-guardrails", "session-rules.mjs"],
  ["project-guardrails", "session-entrypoints.mjs"],
  ["skill-forge", "stop-skill-nudge.mjs"],
  ["skill-forge", "session-skill-rules.mjs"],
  ["memory-loop", "recall-memory.mjs"],
];

check("入口兜底：每个入口的顶层 catch 都走 emitFailOpen（不是 emitPass）", () => {
  const bad = [];
  for (const [plugin, script] of ENTRY_SCRIPTS) {
    const src = readFileSync(join(REPO, "plugins", plugin, "hooks", script), "utf-8");
    if (!/catch \(err\) \{\s*emitFailOpen\(err\)/.test(src)) bad.push(`${plugin}/${script}`);
  }
  assert(bad.length === 0, `这些入口的顶层 catch 没走 emitFailOpen：${bad.join(", ")}`);
  return `${ENTRY_SCRIPTS.length} 个入口已接 emitFailOpen`;
});

check("skill-forge / 同 session 第二次 → 节流放行", () => {
  const root = makeProject("sf-throttle", {});
  const payload = {
    hook_event_name: "Stop",
    session_id: `th-${RUN_ID}`,
    cwd: root,
    last_assistant_message: NUDGE_MSG,
  };
  const first = runHook("skill-forge", "stop-skill-nudge.mjs", payload, root);
  assert(parseOut(first.stdout)?.decision === "block", "第一次应推 block");
  const second = runHook("skill-forge", "stop-skill-nudge.mjs", payload, root);
  assert(second.stdout.trim() === "", `第二次应被节流放行，实际：${second.stdout.slice(0, 200)}`);
  return "每 session 只推一次";
});

// ---------------------------------------------------------------------------
// 注入体积上限：宿主的 stdout 上限是 64 KiB，溢出即杀进程
// ---------------------------------------------------------------------------

check("project-guardrails / context 超长 → 截断且仍远低于 64 KiB", () => {
  const big = "本项目约定：".repeat(9000); // ~54k 字符
  const root = makeProject("pg-bigcontext", {
    ".agents/guardrails.json": JSON.stringify({
      version: 1,
      context: [big, "第二条短约定", big],
      rules: [],
    }),
  });
  const r = runHook("project-guardrails", "session-rules.mjs", {
    hook_event_name: "SessionStart",
    session_id: "bc1",
    cwd: root,
    source: "startup",
  }, root);
  const out = parseOut(r.stdout);
  assert(out, `stdout 应是 JSON，实际：${r.stdout.slice(0, 200)}`);
  const ctx = out.hookSpecificOutput?.additionalContext ?? "";
  const bytes = Buffer.byteLength(r.stdout, "utf-8");
  assert(bytes < 64 * 1024, `stdout 必须低于 64 KiB，实际 ${(bytes / 1024).toFixed(1)} KiB`);
  // 关键：超长单条要**截断保留开头**，不能整条丢掉变成空块
  assert(ctx.includes("本项目约定："), "超长的那条约定必须截断保留，而不是整条丢掉");
  assert(ctx.includes("…"), "截断处应有省略号");
  assert(ctx.includes("已显示"), `截断时应说明显示了几条，实际：${ctx.slice(-200)}`);
  assert(ctx.includes("共 3 条"), "应说明总条数");
  return `stdout ${(bytes / 1024).toFixed(1)} KiB（截断生效）`;
});

// ---------------------------------------------------------------------------
// 脚本层：contract-check 不许假绿
// ---------------------------------------------------------------------------

const CONTRACT_CHECK = join(REPO, "scripts", "contract-check.mjs");

check("scripts / contract-check 对本仓 plugins/ 仍全绿", () => {
  const res = spawnSync("node", [CONTRACT_CHECK], { encoding: "utf-8", cwd: REPO });
  assert(res.status === 0, `本仓核对应通过，实际 exit ${res.status}\n${(res.stdout || "").slice(-600)}`);
  return "0 项不符";
});

check("scripts / contract-check 指错目录不再假绿", () => {
  const bogus = join(FIXTURES, `cc-bogus-${RUN_ID}`);
  mkdirSync(bogus, { recursive: true });
  const res = spawnSync("node", [CONTRACT_CHECK, bogus], { encoding: "utf-8", cwd: REPO });
  const text = `${res.stdout ?? ""}${res.stderr ?? ""}`;
  assert(res.status !== 0, `指错目录必须非 0 退出，实际 ${res.status}\n${text.slice(-400)}`);
  assert(!/契约核对完成：0 项检查/.test(text), `不应报「0 项检查」的成功：${text.slice(-400)}`);
  return `exit=${res.status}（不再假绿）`;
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
