# xAI 官方 TypeScript SDK 学习示例

xAI 官方 TS SDK，npm 包名 `@xai-official/sdk`（钉 `0.2.8`，Apache-2.0，零运行时依赖）。它是对 xAI REST API 的 typed ESM 封装，核心是 Responses API（`client.responses.create`），另含图像/视频生成、Files、Batch、Voice、tokenizer、模型与账户查询。客户端类叫 `SpaceXSI`（旧名 `SpaceXAI` 是 deprecated 别名）。

官方 README 明确 1.0 前接口会变，所以钉精确版本并读 changelog。

官方文档：<https://docs.x.ai> · 仓库：<https://github.com/xai-org/xai-sdk-ts> · API Key：<https://console.x.ai>

## 前置条件

- Node.js 22.18+（SDK 自身硬要求 ≥ 22.13，低版本 `assertNodeVersion()` 直接抛错）
- 一个**实现了 Responses API** 的端点 baseURL + API Key + 模型名（纯 OpenAI `chat/completions` 兼容端点不行）

## 快速开始

```bash
npm install
# 把 .env.example 里的三个 THIRD_PARTY_* 变量填进 .env

npm run models       # 列模型 + 校验 Key（GET /models、GET /api-key）
npm run quickstart   # 最简一发：responses.create → toText() + usage
npm run streaming    # 流式：on("text") / on("reasoning") → done()
npm run tools        # 函数工具多轮循环：add → multiply → 最终回答
npm run typecheck    # tsc --noEmit 纯类型检查，不产出
```

npm script 带 `--env-file-if-exists=.env`，配置自动加载。走官方就把 baseURL 填 `https://api.x.ai/v1`、Key 填 console.x.ai 的 `XAI_API_KEY`。

## 核心用法

```ts
import { SpaceXSI, isFunctionCall, type Tool } from "@xai-official/sdk";

const client = new SpaceXSI({ baseURL, apiKey });   // 不传则读 XAI_API_KEY、打 api.x.ai/v1

// 非流式（底层仍走流式，resolve 出完整 ModelResponse）
const response = await client.responses.create({ model, input: "为什么天是蓝的？" });
response.toText();                          // 只取答案文本，不含推理
response.usage.total_tokens;

// 流式：on() 是增量回调，done() 收完整 response
const stream = await client.responses.create({ model, input, stream: true, reasoning: { effort: "low" } });
const final = await stream.on("text", (t) => process.stdout.write(t)).done();

// 函数工具：裸 JSON Schema 描述，模型回 function_call，自己执行再回传 function_call_output
const tools: Array<Tool> = [{ type: "function", name: "add", parameters: { type: "object" /* … */ } }];
const r = await client.responses.create({ model, input, tools, parallel_tool_calls: false });
const call = r.output.find(isFunctionCall);
```

`src/tools.ts` 手写 tool loop（封顶 6 轮）：模型回 `function_call`，你执行后把 `function_call_output` 追加进 `input` 再发一轮，直到某轮无工具调用。

## 坑

- **走 Responses API，不是 chat/completions。** 请求打 `POST {baseURL}/responses`；只实现 OpenAI `chat/completions` 的端点接不上。
- **tool loop 要自己写。** SDK 不自动执行函数工具；`parallel_tool_calls: false` 让每轮只调一个，便于观察。
- **函数工具参数用裸 JSON Schema，不是 zod**（和 `openai-agents-sdk` 的 zod 写法不同）。模型给的函数名和参数当不可信输入，先校验再执行。
- **`toText()` 只取答案，推理另算。** 推理 token 在 `usage.output_tokens_details.reasoning_tokens`，不会混进答案文本。
- **`account.apiKey()` 在网关上 404。** 它打 `GET /api-key`，网关没实现时 `src/models.ts` 已 try/catch 跳过，不影响对话。
- **不传 `stream` 时底层仍走流式**，resolve 出完整 response（避免长推理请求被 Node fetch 的 5 分钟等头限制掐断）；要 plain JSON 请求体显式传 `stream: false`。
- **`store` SDK 默认 `false`，API wire 默认 `true`。** wire 默认会把 response 存 30 天；跨轮 `previous_response_id` 复用需显式 `store: true`。
- **推理模型可能等很久才出首字。** 给 UI 流式输出时设 `reasoning: { effort: "low" }`，或监听 `"reasoning"` 事件展示思考过程。流中途出错不重试。
- 相对 import 要带 `.ts` 后缀，Node 只做类型擦除、不做后缀推断。

## 备注

命名坑：npm `xai-sdk`、`grok-sdk`、`xai`、`grok-code` 都不是官方包；官方 TS 包唯一是 `@xai-official/sdk`（另有 PyPI `xai-sdk` 和 Rust CLI `grok-build`）。

验证：`npm run typecheck`（strict）零报错；`@xai-official/sdk@0.2.8`，4 个示例均经网关实跑通过（网关无 grok 模型，用 `openrouter/free` 验证的是 SDK 的 API 面与协议，换官方端点 + grok 模型即同一套代码）。
