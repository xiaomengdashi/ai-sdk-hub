# Cursor Agent SDK 学习示例（TypeScript）

Cursor Agent SDK（npm 包 `@cursor/sdk`）把 Cursor 的 agent harness 嵌进你自己的 Node 进程。模型推理走 Cursor 托管（用 Cursor API Key 计费），代码执行的位置二选一：`local`（agent loop 在本进程内跑，读你磁盘上的 `cwd`）或 `cloud`（在 Cursor 的隔离 VM 里 clone 你的 repo 跑）。

它不是一个「自己接模型 API 的编排框架」，而是一个已经带好 shell / read / edit / grep / 子 agent / MCP 全套工具的成品编码 agent，你只负责给提示词、限工具、收事件。

官方文档：<https://cursor.com/docs/api/sdk/typescript>

## 前置条件

- Node.js ≥ 22.18（SDK 用 `node:sqlite`，要求 ≥ 22.13；直接跑 `.ts` 需要 22.18 起的类型擦除）
- 一个 Cursor 账号 + API Key（<https://cursor.com/dashboard/api>），或者跑 `npm run login` 走浏览器登录

## 快速开始

```bash
npm install
cp .env.example .env      # 填 CURSOR_API_KEY；也可以留空，改用 npm run login

npm run models            # 列出账号能用的模型 id（建议先跑）
npm run quickstart        # Agent.prompt() 一发即走
npm run streaming         # Agent.create() + send() + run.stream()，看完整事件流
npm run custom-tools      # 进程内自定义工具 + 同会话多轮追问
npm run login             # 浏览器登录，铸造 90 天有效的 Key 存到 ~/.cursor/sdk/auth.json
```

npm script 都带 `--env-file-if-exists=.env`，凭证自动加载。

## 核心用法

```ts
import { Agent } from "@cursor/sdk";

// 一发即走
const result = await Agent.prompt("这个目录里有什么？", {
  apiKey: process.env.CURSOR_API_KEY,
  model: { id: "auto" },            // local agent 必填；cloud 可省
  tools: ["read", "grep", "glob", "ls"],
  local: { cwd: process.cwd() },    // 传 local = 本地跑；传 cloud = 云端 VM 跑
});
result.result;   // 最终文本
result.usage;    // token 用量

// 多轮 / 看事件流
const agent = await Agent.create({ name: "demo", apiKey, model, tools, local: { cwd } });
const run = await agent.send("……");
for await (const event of run.stream()) { /* 按 event.type 判别 */ }
const r2 = await agent.send("追问");   // 同会话，历史自动持久化
await r2.wait();                       // 不关心中间事件就直接 wait()
agent.close();
```

`run.stream()` 吐的是整条消息，`type` 取 `system` / `thinking` / `assistant` / `tool_call` / `task` / `usage` / `status`。想要 token 级增量，用 `send()` 的 `onDelta` / `onStep` 回调。进程重启后用 `Agent.resume(agent.agentId, { model, tools })` 接着聊。

## 坑

- **`tools` 一定要收窄。** 不传就是该模型的默认工具集，含 `shell` / `edit` / `write` / `delete`，agent 会真改你的文件。示例统一用只读集 `["read", "grep", "glob", "ls"]`。
- **`"shell"` 和 `"mcp"` 是能力组，不是单个工具。** `"mcp"` 连带授予整个 MCP 工具族，包括 `customTools`；漏了它，自定义工具会静默不生效。
- **`tools` / `disallowedTools` / `systemPrompt` 都不持久化。** `Agent.resume()` 时必须重新传一遍，否则续聊的 agent 回到默认工具集。
- **`systemPrompt` 是整体替换，不是追加前缀。** 设置后 Cursor 内置的 harness 提示词全部消失；它有服务端灰度，没权限的账号在第一次 `send` 时才收到 `InvalidArgument`。
- **`tools` / `disallowedTools` / `systemPrompt` 全是 local-only。** 跟 `cloud` 一起传直接抛 `ConfigurationError`；`customTools` 在云端会被忽略，不报错。
- **自定义工具的 `inputSchema` 是普通 JSON Schema，不是 zod。** 回调跑在宿主进程里，永远不需要交互式批准。
- **`run.stream()` 里没有 `result` 事件。** 最终文本从 `run.result` 拿，或自己累加 `assistant` 事件里的 `TextBlock`。
- **本地状态默认落 SQLite（`node:sqlite`）。** 运行时缺这个模块会直接报错，不会自动降级；想换 NDJSON 文件用 `Cursor.configure({ local: { store: new JsonlLocalAgentStore(...) } })`。
- **模型 id 别硬编码。** 账号能用哪些取决于套餐，先跑 `npm run models` 拿真实列表；带参数的模型要传 `model: { id, params: [{ id, value }] }`。
- **`agent.getUsage()` 是账号级功能。** 套餐没开通时直接 403，与 agent 跑没跑成功无关；`src/custom-tools.ts` 已兜住。
- **命名坑。** 官方包只有 npm 的 `@cursor/sdk` 和 PyPI 的 `cursor-sdk`；`cursor-agent`、`@raindrop-ai/cursor-agent-sdk` 都不是官方 SDK。

验证：2026-09-25 用真实 API Key 全量实跑通过；2026-11-10 升级 1.3.1 后重跑 `models` / `quickstart` / `streaming` / `custom-tools` 四条再次通过，`login` 示例未跑。
