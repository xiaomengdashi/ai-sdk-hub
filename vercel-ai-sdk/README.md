# Vercel AI SDK 学习示例（TypeScript）

官方文档：<https://ai-sdk.dev/docs/agents/overview>

Vercel AI SDK（npm 包名就叫 `ai`）是 Vercel 出的统一大模型接口层：一套 API 背后可以换任意供应商。它的 agent 能力不是单独的包，而是 `ai` 里的 `ToolLoopAgent` —— 每一步调 LLM，有 tool call 就执行工具再带着结果调下一步，直到模型不再要工具、工具需要人工批准，或撞上停止条件（默认 `isStepCount(20)`）。

本文件夹只连**第三方 OpenAI 兼容端点**（deepseek / dashscope / moonshot / openrouter / 本地 ollama 都行），不依赖 Vercel 账号。

## 前置条件

- Node.js 22.18+（可直接运行 `.ts`，无需编译；类型擦除默认开启自 22.18）
- 一个 OpenAI 兼容端点的 baseURL + API Key + 模型名

## 快速开始

```bash
npm install
```

把 `.env.example` 里的三个变量填进 `.env`（`.env` 已建好且被 git 忽略，直接编辑它即可），然后：

```bash
npm run quickstart   # 工具循环：agent.generate()，打印最终回答 + 每一步轨迹
npm run streaming    # 流式输出：agent.stream()，边生成边打印文本增量和工具事件
```

`npm` script 里带了 `--env-file-if-exists=.env`，配置会自动加载，**不用手动 export**。命令行临时传的环境变量优先级高于 `.env`，想换一家供应商跑一次可以直接：

```bash
THIRD_PARTY_BASE_URL=https://api.deepseek.com/v1 THIRD_PARTY_MODEL=deepseek-chat npm run quickstart
```

## 目录

- `src/model.ts` — 从 `.env` 读端点配置，建出 `@ai-sdk/openai-compatible` 的 provider 并导出 `model`
- `src/tools.ts` — 两个工具（`lookupTimezone` → `currentTime`）+ agent 的 `instructions`
- `src/quickstart.ts` — `ToolLoopAgent` + `generate()`，非流式
- `src/streaming.ts` — 同一套 agent 配置，改用 `stream()` 读 `fullStream`

两个工具是**故意串成两步**的（先查时区、再查时间），这样一次运行就能跑出 3 个 step，看得见 tool loop 到底循环了几轮。工具本身是纯本地查表 + `Intl`，不联网、不需要额外 Key。

## 核心模式

```ts
import { ToolLoopAgent, isStepCount, tool } from "ai";
import { z } from "zod";

const agent = new ToolLoopAgent({
  id: "time-agent",
  instructions: "……",                  // system prompt
  model,                              // provider(modelId) 返回的对象，也可以是 'openai/gpt-5' 这种字符串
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
result.text;                          // 最终回答
result.steps;                         // 每步的 toolCalls / toolResults / finishReason / text
result.usage;                         // { inputTokens, outputTokens, totalTokens }
```

流式就把 `generate` 换成 `stream`，然后读 `result.fullStream`（能同时拿到 `text-delta`、`tool-call`、`tool-result`、`finish`）；只想要文字的话 `for await (const chunk of result.textStream)` 更省事。

## 实测踩点

以下都是装 `ai@7.0.113` 后翻 `.d.ts` + 真跑验证过的（2026-11-10 升级 7.0.166 后离线复核仍成立），网上大量 v4/v5 示例已过期：

- **没有 `Agent` 这个类**。v7 的 agent 类叫 `ToolLoopAgent`；`Experimental_Agent` 是它的**同一个函数**的别名（运行时 `Experimental_Agent === ToolLoopAgent` 为 true）。`Agent` 只是个 TS 接口（type），`new Agent(...)` 会直接报「不是构造函数」。
- **工具参数字段叫 `inputSchema`**，不是 v4 的 `parameters`。写错了不报错，但模型收不到参数 schema。
- **`stepCountIs` 是废弃别名**，本体是 `isStepCount`（导出表里就是 `isStepCount as stepCountIs`）。
- **字符串 model ID 会走 AI Gateway**。`model: "openai/gpt-5"` 这种写法由内置的 `gateway` 解析，需要 `AI_GATEWAY_API_KEY`，跟你的第三方 Key 无关 —— 所以本文件夹一律传 `provider(modelId)` 返回的模型对象，不传字符串。
- **usage 字段名换了**：是 `inputTokens` / `outputTokens` / `totalTokens`，不是老的 `promptTokens` / `completionTokens`。
- **流式默认拿不到 token 用量**。`fullStream` 的 finish 事件上是 `totalUsage`（不是 `usage`），而且 `@ai-sdk/openai-compatible` 默认不发 `stream_options.include_usage`，导致 `totalUsage` 里全是 `undefined`。必须在建 provider 时加 `includeUsage: true`（`src/model.ts` 已加），实测加上之后请求体里才会出现 `stream_options: {"include_usage":true}`，用量才有值。
- **相对 import 要带 `.ts` 后缀**（`from "./model.ts"`）。Node 22.18+ 只做类型擦除、不做后缀推断，写成 `"./model"` 会找不到模块。

## 备注

- 凭证只走 `.env`（已被 gitignore），`.env.example` 是进 git 的模板，切勿把真实 Key 提交
- 已安装版本：`ai@7.0.166`、`@ai-sdk/openai-compatible@3.0.87`、`zod@4.6.7`（2026-11-10 自 7.0.113 / 3.0.55 / 4.6.5 升级）。关键导出离线复核通过，示例代码零改动；LLM 实跑待网关修复后补跑
- 两个示例都用本地 mock 的 OpenAI 兼容端点跑通过（3 个 step 的工具循环、流式增量与工具事件都验证过），所以代码路径是确定的；填上真实 `.env` 后即可直接跑
- 官方文档的 agents 页面还讲了一个更高层的 `HarnessAgent`，但**它不在 `ai@7.0.166` 里**（7.0.113 与 7.0.166 两版实测 `'HarnessAgent' in ai` 均为 false，7.0.166 的 181 个导出里 agent 类仍只有 `ToolLoopAgent`）—— 文档跑在了正式版前面，照抄会直接 import 失败
- 命名提醒：**不存在叫 `vercel-ai-agent-sdk` 的包**，Vercel 官方的 AI SDK 就是 npm 上的 `ai`，agent 能力在同一个包里
