# Cursor Agent SDK 学习示例（TypeScript）

官方文档：<https://cursor.com/docs/api/sdk/typescript>（概览在 <https://cursor.com/docs/sdk/typescript>）

Cursor Agent SDK（npm 包 `@cursor/sdk`）是把 Cursor 的 agent harness 直接嵌进你自己的 Node 进程：模型推理一律走 Cursor 托管的模型（用你的 Cursor API Key 计费），但**代码执行的位置可以二选一** —— `local`（agent loop 在本进程内跑，直接读你磁盘上的 `cwd`）或 `cloud`（在 Cursor 的隔离 VM 里 clone 你的 repo 跑，能自动开 PR）。

跟 hub 里其它文件夹的最大区别：它不是一个「自己接模型 API 的编排框架」，而是一个**已经带好 shell/read/edit/grep/子 agent/MCP 全套工具的成品编码 agent**，你只负责给提示词、限工具、收事件。

## 前置条件

- Node.js **≥ 22.18**（SDK 自身 `engines` 要求 ≥ 22.13（`node:sqlite`）；直接跑 `.ts` 还需要 22.18 起默认开启的类型擦除，取较高值）
- 一个 Cursor 账号 + API Key（<https://cursor.com/dashboard/api>），**或者**跑 `npm run login` 走浏览器登录

## 快速开始

凭证写在 `.env` 里，不用手动 export：

```bash
npm install

cp .env.example .env      # .env 已建好且被 git 忽略，直接编辑它填 CURSOR_API_KEY
npm run models            # 先列出你账号能用的模型 id（可选，但强烈建议先跑）
npm run quickstart        # Agent.prompt() 一发即走
npm run streaming         # Agent.create() + send() + run.stream()，看完整事件流
npm run custom-tools      # 进程内自定义工具 + 同会话多轮追问
```

没有 API Key 也不想手动生成，可以：

```bash
npm run login             # 打开浏览器登录，铸造一个 90 天有效的 Key 存到 ~/.cursor/sdk/auth.json
```

之后所有示例都会自动回落用这份凭证（`.env` 里的 `CURSOR_API_KEY` 可以一直留空）。npm script 都带 `--env-file-if-exists=.env`，Node 启动时自动加载（已实测：带 flag 时三个变量都是 `string`，不带时是 `undefined`）。

## 目录

- `src/config.ts` — 从 `.env` 读模型 / cwd / 凭证，导出共用的只读工具集
- `src/models.ts` — `Cursor.me()` + `Cursor.models.list()`，查账号身份和可用模型（含参数与变体）
- `src/quickstart.ts` — `Agent.prompt()`：create + send 一轮 + close 的一发即走封装
- `src/streaming.ts` — `Agent.create()` → `agent.send()` → `for await (const e of run.stream())`，按 `event.type` 判别的完整事件流
- `src/custom-tools.ts` — `local.customTools` 进程内回调工具 + 同一个 agent 上多轮追问 + `getUsage()`
- `src/login.ts` — 浏览器登录铸造 API Key
- `tsconfig.json` — 只用于 `npm run typecheck`（`tsc --noEmit`），Node 跑 `.ts` 时不读它

## 核心 API

```ts
import { Agent, Cursor } from "@cursor/sdk";

// 一发即走：返回 RunResult
const result = await Agent.prompt("这个目录里有什么？", {
  apiKey: process.env.CURSOR_API_KEY,
  model: { id: "auto" },            // local agent 必填；cloud 可省（服务端用你的默认模型）
  tools: ["read", "grep", "glob", "ls"],
  local: { cwd: process.cwd() },    // 传 local = 本地跑；传 cloud = 云端 VM 跑
});
result.status;                      // "finished" | "error" | "cancelled"
result.result;                      // 最终文本
result.usage;                       // { inputTokens, outputTokens, cacheReadTokens, ... }

// 多轮 / 要看事件流
const agent = await Agent.create({ name: "demo", apiKey, model, tools, local: { cwd } });
const run = await agent.send("……");                  // 也可以传 { text, images }
for await (const event of run.stream()) { /* … */ }   // AsyncGenerator<SDKMessage>
run.status; run.result; run.usage;                    // 流走完后终态直接挂在句柄上
const r2 = await agent.send("追问");                   // 同会话，历史自动持久化
await r2.wait();                                      // 不关心中间事件就直接 wait()
agent.close();

await Agent.resume(agent.agentId, { model, tools });  // 进程重启后接着聊
```

`run.stream()` 吐的是**整条消息**，`SDKMessage` 是个判别联合，`type` 取这些值：

| `type` | 含义 | 关键字段 |
| --- | --- | --- |
| `system` | 一轮开始 | `model`、`tools`（内置工具名列表） |
| `thinking` | 模型思考 | `text`、`thinking_duration_ms` |
| `assistant` | 模型输出 | `message.content[]`，元素是 `TextBlock` 或 `ToolUseBlock` |
| `tool_call` | 工具调用 | `name`、`status`（running/completed/error）、`args`、`result` |
| `task` | 子 agent | `status`、`text` |
| `usage` | 每轮 token 用量 | `usage` |
| `status` | 生命周期 | `status`（CREATING/RUNNING/FINISHED/ERROR/CANCELLED/EXPIRED） |
| `user` / `request` | 用户消息回显 / 请求 id | — |

想要 token 级增量而不是整条消息，用 `send()` 的回调：`onDelta`（`TextDeltaUpdate` / `ToolCallStartedUpdate` / `TokenDeltaUpdate` 等）和 `onStep`（结构化的 `ConversationStep`）。

账号级操作挂在 `Cursor` 上：`Cursor.me()`、`Cursor.models.list()`、`Cursor.repositories.list()`、`Cursor.auth.login/logout/status()`、`Cursor.configure({ local: { store } })`。

## 坑（1.0.32 上翻 `.d.ts` + 实跑核实，1.3.1 复核仍成立）

- **`tools` 一定要收窄，否则 agent 会真改你的文件**。不传 `tools` = 该模型的默认工具集，里面含 `shell` / `edit` / `write` / `delete`。本文件夹所有示例都传了只读集 `["read","grep","glob","ls"]`，要让它动手自己往 `src/config.ts` 的 `readOnlyTools` 里加。
- **`"shell"` 和 `"mcp"` 是能力组，不是单个工具**：`"shell"` 连带授予 shell stdin 写入，`"mcp"` 连带授予整个 MCP 工具族 —— **包括 `customTools`**。所以用自定义工具时 `tools` 里漏了 `"mcp"`，工具会静默不生效。
- **`tools` / `disallowedTools` / `systemPrompt` 都不持久化**。`Agent.resume()` 时必须重新传一遍，否则续聊的 agent 就回到默认工具集了。
- **`systemPrompt` 是「整体替换」而不是「追加前缀」**（跟 hub 里 `deepagents/` 的行为正好相反）。一旦设置，Cursor 内置的 harness 提示词（编码助手身份、工具调用协议、沟通规范）全部消失，工具 JSON schema 和 rules/skills 等环境上下文不受影响。而且它有服务端灰度，没权限的账号会在**第一次 `send`** 时才收到 `InvalidArgument`（错误里点名 `--system-prompt`），不是建 agent 时报错。
- **未知的工具名在 `Agent.create` / `Agent.resume` 就抛 `ConfigurationError`** 并列出合法名，不会拖到运行时。合法词表是开放的（`ToolName` 里带 `(string & {})`），raw proto 名如 `"web_search_tool_call"` 也收。
- **`tools` / `disallowedTools` / `systemPrompt` / `customTools` 全是 local-only**，跟 `cloud` 一起传直接抛 `ConfigurationError`（`customTools` 在云端是被忽略，不报错）。
- **自定义工具的 `inputSchema` 是普通 JSON Schema 对象，不是 zod**。SDK 自己依赖 `zod@^3`（注意是 v3，hub 其它文件夹用的 v4），但用户代码完全不需要装 zod。`customTools` 的回调跑在宿主进程里，因此永远不需要交互式批准，沙箱 / `autoReview` 模式下也照样执行。
- **`run.stream()` 里没有 `result` 事件**。最终文本要从 `run.result` / `RunResult.result` 拿，或者自己累加 `assistant` 事件里的 `TextBlock`。（`LocalRunStreamEvent` 那层确实有 `result` / `done` 事件，但那是底层解码用的，`stream()` 已经把它拆成了 `SDKMessage`。）
- **本地状态默认落 SQLite，底层是 `node:sqlite` 内建模块，不是 npm 包**。这就是 SDK 要求 Node ≥ 22.13 的真正原因 —— 运行时缺 `node:sqlite` 会**直接报错**（错误原文："node:sqlite is not available in this runtime … Configure a JsonlLocalAgentStore instead"），不会自动降级。想换成 NDJSON 文件就 `Cursor.configure({ local: { store: new JsonlLocalAgentStore(...) } })`。本机 Node 26 上 `node:sqlite` 可用，走的是 SQLite 路径。
- **模型 id 别硬编码**。文档里出现过 `auto`、`auto-smart`、`composer-2.5`，旧的 `composer-2` 会在鉴权时被重定向到 Composer 2.5；账号能用什么取决于你的套餐，所以先跑 `npm run models` 拿真实列表。带参数的模型要传 `model: { id, params: [{ id, value }] }`。
- **API Key 的回落顺序**：显式传的 `apiKey` → `process.env.CURSOR_API_KEY` → `Cursor.auth.login()` 存的凭证。所以 `apiKey` 可以整个不传。
- **`agent.getUsage()` 是账号级功能，不是 SDK 能力**。套餐没开通时直接 403 `feature_unavailable`（`GET /v1/agents/<id>/usage`，`isRetryable: false`），与 agent 跑没跑成功无关；不 try/catch 兜住的话整个脚本会以未捕获异常收尾。`src/custom-tools.ts` 已兜住，没开通就打印提示跳过。
- **本地 agent 不需要另外装 Cursor CLI**，agent loop 就在你的 Node 进程里。原生二进制（ripgrep、tree-sitter）打在按平台拆分的 `@cursor/sdk-<os>-<arch>` 包里（darwin-arm64 约 10 MB），它是 `@cursor/sdk` 的 **optionalDependency，`npm install` 会自动装上**，不用手动管；`resolvePlatformPackagePath` 找不到它时只是关掉「shell 命令分析」这一项。真正独立的 headless CLI 是另一条线，走 curl 安装、不是 npm 包。
- **相对 import 要带 `.ts` 后缀**（`from "./config.ts"`）。Node 只做类型擦除、不做后缀推断。
- **命名坑**：官方包只有 npm 的 `@cursor/sdk` 和 PyPI 的 `cursor-sdk`。npm `cursor-agent`（第三方 zalab-inc，2025 停更）、PyPI `cursor-agent`（脚手架工具）、PyPI `cursor`（终端光标工具，完全无关）、`@raindrop-ai/cursor-agent-sdk`、`cursor-hooks` 全都不是官方 SDK。

## 备注

- 已安装版本：`@cursor/sdk@1.3.1` + 自动带上的 `@cursor/sdk-darwin-arm64@1.3.1`（repo `cursor/cursor`，Anysphere 官方）；devDeps 只有 `typescript` + `@types/node`。2026-11-10 自 1.0.32 升级，示例代码零改动
- **验证到什么程度**：`npm run typecheck`（tsc 7.0.2）对全部 6 个 src 文件零报错，SDK 在 Node ESM 下 import 正常、`Agent` / `Cursor` 的静态方法逐个核对过、缺凭证时按预期抛出上面那条中文提示、`.env` 加载与 gitignore 都实测过。**2026-09-25 已用真实 API Key 连官方后端全量实跑**：`models`（41 个模型）、`quickstart`（`Agent.prompt` 一发即走，Auto 模型 23s）、`streaming`（完整事件流 + 终态挂 run 句柄）、`custom-tools`（`"mcp"` 能力组下 `get_weather` 两次调用 + 同会话第二轮追问 + `Agent.resume` 用的 agentId）全部通过；唯一例外是 `getUsage()` 403（账号未开通，见上）。`login` 示例未跑（已有 Key）。**2026-11-10 升级 1.3.1 后重跑**：typecheck + `models` / `quickstart` / `streaming` / `custom-tools` 四条再次全部通过（含 MCP 自定义工具与 `getUsage()` 403 兜底），示例代码零改动。
- 凭证只走 `.env`（已被 gitignore），`.env.example` 是进 git 的模板，切勿把真实 Key 提交
- `npm run login` 铸出来的 Key 会明文存在 `~/.cursor/sdk/auth.json`（0600 权限），`src/login.ts` 故意**不把它打印到终端**；想撤销去 dashboard 的 API Keys 页面
- 云端 agent 的 id 以 `bc-` 开头，`Agent.get/list/archive/delete` 靠这个前缀自动路由到云 API；`get` / `archive` / `delete` 都是 cloud-only
- 不带 repo 的云端 agent（`cloud: { repos: [] }`）需要账号或团队开通，且 repository-scoped 的 API Key 建不出来
