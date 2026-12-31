# OpenAI Agents SDK 学习示例（TypeScript）

OpenAI Agents SDK 是一个轻量多 Agent 编排框架：用 `Agent` 描述角色与指令，用 `run()` 跑一轮对话，Agent 之间可以通过 handoffs 互相转交任务，并支持工具调用、guardrails、会话状态与 tracing。

官方文档：<https://developers.openai.com/api/docs/guides/agents/sdk>

## 前置条件

- Node.js 24+（`src/third-party-model.ts` 用 `import.meta.main` 做入口守卫，该属性 Node 24 起才提供，Node 22/23 下会**静默退出**、不报错）
- 一个 OpenAI API Key

## 快速开始

```bash
npm install
cp .env.example .env      # 填入 OPENAI_API_KEY

npm run quickstart      # Agent + run()，读 result.finalOutput
npm run tool            # tool() + zod 定义参数，挂到 Agent 的 tools 上
npm run third-party     # 把模型换成第三方 OpenAI 兼容端点
```

npm script 都带 `--env-file-if-exists=.env`，`.env` 自动加载。`third-party` 用 `THIRD_PARTY_BASE_URL` / `THIRD_PARTY_API_KEY` / `THIRD_PARTY_MODEL` 三个变量，任一为空会在发请求前报错退出。

## 核心用法

```ts
import { Agent, run, tool } from "@openai/agents";
import { z } from "zod";

const addTool = tool({
  name: "add",
  description: "把两个数字相加，返回结果",
  parameters: z.object({ a: z.number(), b: z.number() }),
  execute: async ({ a, b }) => ({ result: a + b }),
});

const agent = new Agent({
  name: "Math assistant",
  instructions: "你是一位数学助手。用户问加法时，请优先调用 add 工具。",
  tools: [addTool],
});

const result = await run(agent, "3 + 7 等于几？");
result.finalOutput;
```

要点：

- `parameters` 用 zod object 描述参数，模型据此生成调用；`strict` 默认开启，zod 参数必须覆盖模型返回的所有字段。
- SDK 另内置了 `shellTool`、`applyPatchTool`、`toolSearchTool`，可直接 import。

## 接第三方 OpenAI 兼容端点

`src/third-party-model.ts` 里两种写法：改全局默认（`setOpenAIAPI("chat_completions")` + `setDefaultOpenAIClient`），或只换单个 Agent（`model: new OpenAIChatCompletionsModel(...)`）。三个实测踩点：

- **必须切 Chat Completions。** SDK 默认走 OpenAI 的 Responses API，绝大多数第三方端点只兼容 Chat Completions，不切会直接报错。
- **关掉 tracing。** `setTracingDisabled(true)`，否则 trace 回传 OpenAI 平台，用第三方 key 必然失败。
- **`run()` 不接受 `runConfig`。** 0.21.0 复核仍成立，网上大量示例已过期。想限定单次运行的 provider，用 `new Runner({ modelProvider, tracingDisabled: true })`。

## 备注

- 官方文档另有 Python 版（`pip install openai-agents`），本文件夹选 TypeScript 以便和 `qoder-agent-sdk/` 对比。
- 没有名为 `chatgpt-agent-sdk` 的公开包，OpenAI 官方的 Agent SDK 就是 `@openai/agents`。

验证：`@openai/agents@0.21.0`，导出与示例语法离线验证通过，代码零改动；LLM 实跑待网关修复后补跑。
