# Pi Coding Agent 学习示例（TypeScript）

Pi 是一个极简、可扩展的终端 coding agent，属于「harness 型」SDK：内置 `read / bash / edit / write` 等文件工具、session 持久化、skills / extensions 扩展系统，SDK 就是把这套 harness 嵌进你自己的 Node 进程。

本文件夹只连第三方 OpenAI 兼容端点（deepseek / dashscope / moonshot / openrouter / 本地 ollama 都行），不依赖任何官方云账号。

官方文档：<https://pi.dev> · SDK 文档：<https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/sdk.md>

## 前置条件

- Node.js 22.19+（pi 的 engines 要求，比本仓库其它 SDK 都高）
- 一个 OpenAI 兼容端点的 baseURL + API Key + 模型名

## 快速开始

```bash
npm install
# 把 .env.example 里的三个 THIRD_PARTY_* 变量填进 .env

npm run models      # 列出 models.json 注册的模型 + 凭证校验通过的可用模型
npm run quickstart  # 在沙箱目录里真调内置工具（bash + read），流式输出 + 会话轨迹
npm run tools       # 自定义工具两步链（lookupTimezone → currentTime），关掉内置工具
npm run typecheck   # tsc --noEmit
```

npm script 带 `--env-file-if-exists=.env`，配置自动加载。`.pi-agent/` 是本文件夹专属的 agentDir，`sandbox/` 是 quickstart 的沙箱目录，两者都被 git 忽略。

## 核心用法

```ts
import { createAgentSession, defineTool, ModelRuntime, SessionManager } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";

const modelRuntime = await ModelRuntime.create({ authPath, modelsPath });
const { session } = await createAgentSession({
  agentDir,                                    // 决定 models.json / auth.json 的位置
  modelRuntime,
  model: modelRuntime.getModel("third-party", "deepseek-chat"),  // Model 对象，不是字符串
  cwd: sandboxDir,                             // 内置工具的工作目录
  sessionManager: SessionManager.inMemory(sandboxDir),  // 不传默认写 session 文件到磁盘
  noTools: "builtin",                          // 可选：关掉 read / bash / edit / write
  customTools: [defineTool({
    name: "lookupTimezone",
    description: "查城市所在的 IANA 时区",
    parameters: Type.Object({ city: Type.String() }),   // TypeBox，不是 zod
    execute: async (_id, { city }) => ({ content: [{ type: "text", text: "..." }], details: {} }),
  })],
});

session.subscribe((event) => { /* message_update / tool_execution_start … */ });  // 必须在 prompt 之前
await session.prompt("现在北京几点？");
session.getLastAssistantText();   // 最终回答
session.state.messages;           // 完整会话轨迹
session.dispose();
```

接第三方端点的唯一入口是 agentDir 下的 `models.json`（`src/config.ts` 每次运行时生成）。`apiKey` 支持 `${ENV}` 插值，真实 Key 不落盘。

## 坑

- **包名。** 认准 `@earendil-works/pi-coding-agent`；老 scope `@mariozechner/pi` 现在是 GPU pods 管理工具，`@mariozechner/pi-agent` 停在 0.9.0 没人更新。
- **接第三方端点只能靠 agentDir 下的 `models.json`**（默认 `~/.pi/agent/models.json`）。项目级 `.pi/` 只放 settings / extensions / skills，不放 models.json；自包含示例用 `createAgentSession({ agentDir })` 指到项目内。
- **`ModelRuntime.create` 不传 `authPath` 会读全局 `~/.pi/agent/auth.json`**，本机登录过的其它 provider 会混进可用模型列表。
- **`model` 要传 `Model` 对象**，从 `ModelRuntime.getModel(provider, id)` 拿，不是 `'provider/id'` 字符串。
- **自定义工具的参数 schema 是 TypeBox**（npm 包就叫 `typebox`），建议包一层 `defineTool()`，否则类型推断会丢。
- **流式输出必须先 `subscribe` 再 `prompt`。** `prompt()` 要等整个 run 结束才 resolve，中途插消息得用 `steer()` / `followUp()`。
- **不传 `sessionManager` 会把 session 写到磁盘**（JSONL），脚本式示例用 `SessionManager.inMemory(cwd)` 最省心。
- 工具事件叫 `tool_execution_start / update / end`，`tool_call / tool_result` 是 extension 系统里的事件名，别混。
- **关掉内置工具时请求体省略 `tools` 字段**（1.5.1 起）。若代理要求历史有工具调用时必须带 `tools`（如旧版 LiteLLM 前置 Anthropic），在 `models.json` 该模型下设 `compat.requiresToolsWithToolHistory: true`。

验证：`@earendil-works/pi-coding-agent@1.5.2` + `typebox@1.4.7`，typecheck 零改动通过，`models` / `quickstart` / `tools` 经网关全量 LLM 实跑通过。
