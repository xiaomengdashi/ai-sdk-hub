# Claude Agent SDK 学习示例（TypeScript）

Claude Agent SDK（npm 包 `@anthropic-ai/claude-agent-sdk`，前身叫 Claude Code SDK）把 Claude Code 这个成品 coding agent 嵌进你自己的 Node 进程：`query()` 拉起一个随包发布的 `claude` 子进程，带上 Read / Edit / Bash / Glob / Grep / Agent 等全套内置工具跑 agent loop，你只负责给 prompt、划工具和权限、收消息流。

它不是一个「自己接模型 API 的编排框架」：没有 `messages` 数组让你自己拼，模型只能走 Claude Code 支持的凭证（Anthropic API Key、Claude 订阅登录、Bedrock / Vertex，或讲 Anthropic Messages 协议的第三方端点）。子进程会读取本机的 `~/.claude` 配置（登录态、settings、MCP），想隔离要显式传参。

官方文档：<https://code.claude.com/docs/en/agent-sdk/overview>　TypeScript 参考：<https://code.claude.com/docs/en/agent-sdk/typescript>

## 前置条件

- Node.js ≥ 22.18（直接跑 `.ts` 需要类型擦除）
- 凭证三选一，SDK 子进程按 Claude Code CLI 的顺序自己找：
  1. 本机已经 `claude login` 过，或 `~/.claude/settings.json` 的 `env` 里配好了端点和密钥 → 什么都不用填
  2. Anthropic 官方 API Key：`.env` 里填 `ANTHROPIC_API_KEY`
  3. 第三方 Anthropic 兼容端点：`ANTHROPIC_BASE_URL`（填根地址，别带 `/v1/messages`）+ `ANTHROPIC_AUTH_TOKEN`

## 快速开始

```bash
npm install
cp .env.example .env      # 凭证可以留空，见文件里的说明

npm run models            # 不花 token：列模型、账号、子 agent（建议先跑，验证凭证通不通）
npm run quickstart        # query() 一发即走，看 system / assistant / user / result 四类消息
npm run streaming         # includePartialMessages，逐字打印，看 tool 入参是怎么分片到的
npm run custom-tools      # 进程内 MCP 工具（tool() + createSdkMcpServer()）+ resume 多轮
npm run permissions       # canUseTool 权限回调：哪些命令根本不问、哪些放行、哪些拒绝
npm run hooks             # SessionStart / UserPromptSubmit / PreToolUse / PostToolUse / Stop
npm run subagents         # agents 定义子 agent，主 agent 用 Agent 工具委派
npm run structured        # outputFormat 传 JSON Schema，拿 structured_output
npm run sessions          # listSessions / getSessionMessages / resume / renameSession
npm run typecheck
```

npm script 都带 `--env-file-if-exists=.env`，凭证自动加载。

## 核心用法

```ts
import { query } from "@anthropic-ai/claude-agent-sdk";

// 每个 turn 一次 query()：传 prompt，拿到 AsyncGenerator<SDKMessage>，迭代到 type 'result' 结束
const q = query({
  prompt: "这个目录里有什么？",
  options: {
    cwd: process.cwd(),
    tools: ["Read", "Glob", "Grep"],   // 内置工具白名单；不传就是全集（含 Bash / Edit / Write）
    permissionMode: "default",
    // canUseTool: async (tool, input) => ({ behavior: "allow" }),   // 权限回调
    // resume: sessionId,                                                // 接着上一轮聊
    // includePartialMessages: true, mcpServers: {...}, hooks: {...}
  },
});

for await (const message of q) {
  switch (message.type) {
    case "system":    // subtype 'init' 那条是运行环境：模型、cwd、工具列表、MCP 状态
    case "assistant": // message.content：text / thinking / tool_use 块
    case "user":      // 工具结果以 tool_result 块回流给模型
    case "result":    // subtype 'success' 才有 result / structured_output；否则看 errors[]
  }
}
```

多轮就传 `options.resume = 上一轮 result 消息里的 session_id`。进程内工具：`tool(name, desc, zodRawShape, handler)` + `createSdkMcpServer({ name, tools })` 挂到 `mcpServers`，模型看到的名字是 `mcp__<name>__<tool>`，要放进 `allowedTools` 才免审批。会话记录由 CLI 落在 `~/.claude/projects/`，`listSessions({ dir })` 只读本地文件。

## 坑

- **`tools` 和 `allowedTools` 不是一回事。** `tools` 决定哪些内置工具存在（不传 = 全集，含 Bash / Edit / Write），`allowedTools` 只是免审批。示例统一只开 `["Read", "Glob", "Grep"]`。
- **不传 `strictMcpConfig: true`，本机所有 MCP 都会被带进会话。** `~/.claude.json` 里的 MCP server 和插件（playwright、web-reader……）全部挂载，又慢又给模型塞一堆无关工具。`src/config.ts` 默认开了它，只保留示例自己传的 `mcpServers`。
- **Claude Code 会把一批只读命令直接放行，不回调 `canUseTool`。** `ls`、`cat`、`pwd`、`whoami`、`node -v` 这类在 CLI 内部就判定了，想演示审批要用真有副作用的命令（`src/permissions.ts` 用 `mkdir` / `touch` 演示）。
- **`canUseTool` 的返回只有 `allow` / `deny`，没有 `ask`。** 无头模式下没人可问；`deny` 必带 `message`，模型会看到原因并在回答里说明。
- **`type: 'system'` 有二十多种 `subtype`。** `thinking_tokens`、`api_retry`、`hook_started`……都是 system；只有 `subtype === 'init'` 那条是运行环境信息，按 `type` 判别会拿错。
- **`result` 的错误臂没有 `result` 字段，只有 `errors[]`。** 先按 `subtype === 'success'` 收窄再读 `result` / `structured_output`。
- **`tool()` 是位置参数，第三个是 zod raw shape。** `tool(name, desc, { city: z.string() }, handler)`，不是 `z.object(...)`；handler 返回 MCP 的 `CallToolResult`（`{ content: [{ type: "text", text }] }`）。`zod` 是 SDK 的 peer dependency，要自己装。
- **进程内工具名是 `mcp__<server name>__<tool name>`。** 不放进 `allowedTools` 就会走权限询问，无头模式下等于被拒；init 消息的 `mcp_servers` 里能看到它挂上了没有。
- **`supportedModels()` / `accountInfo()` 这类控制请求只在流式输入模式下可用。** `prompt` 要传 `AsyncIterable<SDKUserMessage>` 而不是字符串；`src/models.ts` 用一个永不吐出 prompt 的生成器把子进程当查询机，不花 token。
- **流式模式下工具入参是分片到的。** `content_block_delta` 里的 `input_json_delta.partial_json` 要自己拼成完整 JSON；`stream_event` 之外整条 `assistant` 消息照发，别重复打印。
- **`options.env` 会整体替换子进程环境。** 要注入 provider 时写 `{ ...process.env, ...providerEnv }`，否则 `PATH` / `HOME` 全丢。
- **`settingSources` 省略 = 和 `claude -p` 一样加载全部设置。** 本机 `~/.claude/settings.json` 里的端点和密钥靠它生效；在不信任的目录里跑时传 `[]`（隔离模式，连 CLAUDE.md 都不读）。
- **`permissionMode` 省略时不一定是 `'default'`。** 以 settings 里的 `permissions.defaultMode` 为准，没有才回落到 `auto`；要保留人工审批就显式传 `'default'`。
- **子 agent 委派工具的规范名是 `Agent`，`Task` 是旧别名。** `tools` / `allowedTools` / hooks 里两个都认（`LEGACY_TOOL_NAME_ALIASES`），但内置 2.1.358 的 init 消息 `tools` 字段里显示的仍是 `Task`，别照着它写。`Agent` 也是内置工具，`tools` 白名单里没有它就委派不了。
- **`maxThinkingTokens` 已废弃，用 `thinking: { type: 'adaptive' | 'enabled' | 'disabled' }`。**
- **会话按 cwd 隔离。** 换目录、改目录名之后旧会话就列不出来了——它们还在 `~/.claude/projects/<cwd 把 / 换成 ->` 里，把目录名改成新路径的编码即可找回。
- **`renameSession` 的标题不能为空字符串**，会直接抛 `title must be non-empty`；`deleteSession` / `archiveSession` / `forkSession` 是同一族，都只改本地文件。

验证：2026-01-01 用 SDK 0.3.358（内置 Claude Code 2.1.358）接第三方 Anthropic 兼容端点实跑：`models`、`quickstart`、`streaming`、`custom-tools` 通过；`sessions` 里不花 token 的本地部分（`listSessions` / `getSessionMessages` / `renameSession` / `deleteSession`）单独验证通过。`permissions` / `hooks` / `subagents` / `structured` 以及 `sessions` 的 `resume` 那一步，验证时端点一直返回 429 限流，只过了 `tsc --noEmit`，没有实跑。
