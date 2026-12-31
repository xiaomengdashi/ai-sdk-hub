# Vercel AI SDK 学习示例（TypeScript）

Vercel AI SDK（npm 包名就叫 `ai`）是 Vercel 出的统一大模型接口层：一套 API 背后可以换任意供应商。它的 agent 能力不是单独的包，而是 `ai` 里的 `ToolLoopAgent`——每一步调 LLM，有 tool call 就执行工具再带着结果调下一步，直到模型不再要工具、工具需要人工批准，或撞上停止条件（默认 `isStepCount(20)`）。

本文件夹只连第三方 OpenAI 兼容端点（deepseek / dashscope / moonshot / openrouter / 本地 ollama 都行），不依赖 Vercel 账号。

官方文档：<https://ai-sdk.dev/docs/agents/overview>

## 前置条件

- Node.js 22.18+（可直接运行 `.ts`，无需编译）
- 一个 OpenAI 兼容端点的 baseURL + API Key + 模型名

## 快速开始

```bash
npm install
# 把 .env.example 里的三个 THIRD_PARTY_* 变量填进 .env

npm run quickstart   # 工具循环：agent.generate()，打印最终回答 + 每一步轨迹
npm run streaming    # 流式输出：agent.stream()，边生成边打印文本增量和工具事件
```

npm script 带 `--env-file-if-exists=.env`，配置自动加载。命令行临时传的环境变量优先于 `.env`，想换一家供应商跑一次可以直接：

```bash
THIRD_PARTY_BASE_URL=https://api.deepseek.com/v1 THIRD_PARTY_MODEL=deepseek-chat npm run quickstart
```

## 核心用法

```ts
import { ToolLoopAgent, isStepCount, tool } from "ai";
import { z } from "zod";

const agent = new ToolLoopAgent({
  id: "time-agent",
  instructions: "……",                  // system prompt
  model,                              // provider(modelId) 返回的对象
  tools: {
    lookupTimezone: tool({
      description: "查城市所在的 IANA 时区",
      inputSchema: z.object({ city: z.string() }),   // 不是 v4 的 parameters
      execute: async ({ city }) => ({ city, timezone: "Asia/Shanghai" }),
    }),
  },
  stopWhen: isStepCount(6),           // 不写就是默认 isStepCount(20)
});

const result = await agent.generate({ prompt: "现在北京几点？" });
result.text;     // 最终回答
result.steps;    // 每步的 toolCalls / toolResults / finishReason / text
result.usage;    // { inputTokens, outputTokens, totalTokens }
```

两个工具故意串成两步（先查时区、再查时间），一次运行就能跑出 3 个 step，看得见 tool loop 循环了几轮。流式把 `generate` 换成 `stream`，读 `result.fullStream`（同时拿到 `text-delta`、`tool-call`、`tool-result`、`finish`）。

## 坑

网上大量 v4 / v5 示例已过期：

- **没有 `Agent` 这个类。** v7 的 agent 类叫 `ToolLoopAgent`；`Experimental_Agent` 是同一个函数的别名，`Agent` 只是 TS 接口，`new Agent(...)` 会报「不是构造函数」。
- **工具参数字段叫 `inputSchema`**，不是 v4 的 `parameters`。写错了不报错，但模型收不到参数 schema。
- **`stepCountIs` 是废弃别名**，本体是 `isStepCount`。
- **字符串 model ID 会走 AI Gateway。** `model: "openai/gpt-5"` 由内置 gateway 解析，需要 `AI_GATEWAY_API_KEY`，和你的第三方 Key 无关；这里一律传 `provider(modelId)` 返回的模型对象。
- **usage 字段名换了**：是 `inputTokens` / `outputTokens` / `totalTokens`，不是 `promptTokens` / `completionTokens`。
- **流式默认拿不到 token 用量。** finish 事件上是 `totalUsage`，且 `@ai-sdk/openai-compatible` 默认不发 `stream_options.include_usage`；建 provider 时要加 `includeUsage: true`（`src/model.ts` 已加）。
- **官方文档提到的 `HarnessAgent` 不在 `ai@7.0.166` 里**，照抄会 import 失败。
- **不存在叫 `vercel-ai-agent-sdk` 的包**，Vercel 官方的 AI SDK 就是 npm 上的 `ai`。
- 相对 import 要带 `.ts` 后缀，Node 只做类型擦除、不做后缀推断。

验证：`ai@7.0.166`，关键导出离线复核通过，示例代码零改动；两个示例都用本地 mock 的 OpenAI 兼容端点跑通过（3 个 step 的工具循环、流式增量与工具事件），填上真实 `.env` 即可直接跑。
