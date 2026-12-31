# Gemini 官方 TypeScript SDK 学习示例

Google 官方 `@google/genai`（钉 3.6.1）的学习示例，覆盖 Gemini Developer API 的模型列表、内容生成、流式输出和函数调用。走 Gemini 原生 REST 协议，不是 OpenAI `chat/completions`。

官方文档：<https://googleapis.github.io/js-genai/> · 仓库：<https://github.com/googleapis/js-genai> · API Key：<https://aistudio.google.com/apikey>

## 前置条件

- Node.js 22.18+（SDK 从 3.0 起要求 Node 22；本示例直接执行 `.ts`）
- Gemini Developer API Key，或兼容 Gemini REST 协议的端点

## 快速开始

```bash
npm install
cp .env.example .env      # 填下面三个变量

npm run models       # 列出可用模型
npm run quickstart   # generateContent，打印回答与 token 用量
npm run streaming    # streamGenerateContent?alt=sse，逐块输出
npm run tools        # 函数调用：add(3, 7) → multiply(10, 2) → 最终回答
```

| 变量 | 说明 |
| --- | --- |
| `THIRD_PARTY_BASE_URL` | Gemini 服务根地址。官方填 `https://generativelanguage.googleapis.com`，**不要带 `/v1`**，SDK 会追加 API 版本 |
| `THIRD_PARTY_API_KEY` | Gemini Developer API Key |
| `THIRD_PARTY_MODEL` | 模型 ID，以 `npm run models` 返回结果为准 |

变量沿用仓库其它文件夹的 `THIRD_PARTY_*` 命名。自定义端点必须实现 `models.list`、`generateContent` 和 `streamGenerateContent`。四个示例的 npm script 通过 `--env-file-if-exists=.env` 自动加载配置。

## 核心用法

```ts
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({
  apiKey: process.env.THIRD_PARTY_API_KEY,
  httpOptions: { baseUrl: process.env.THIRD_PARTY_BASE_URL },
});

const response = await ai.models.generateContent({ model, contents: "为什么天空是蓝色的？" });
response.text;
response.usageMetadata?.totalTokenCount;

// 流式：遍历异步生成器
const stream = await ai.models.generateContentStream({ model, contents: "……" });
for await (const chunk of stream) process.stdout.write(chunk.text ?? "");
```

函数调用要自己执行本地函数，把模型返回的 `functionCall` 和本地 `functionResponse` 都放回 `contents`。`src/tools.ts` 每轮只接受白名单工具，执行前校验参数，最多循环 6 轮。

## 坑

- 官方 TypeScript 包是 `@google/genai`，不要和旧的 `@google/generative-ai` 或 Python 的 `google-generativeai` 混淆。
- SDK 会把 `generateContent({ config })` 展平到 HTTP 请求体顶层，例如 `config.tools` 在线格式里变成 `tools`。
- API Key 只放服务端 `.env`，不要提交到 Git 或暴露到浏览器。

验证：`npm run typecheck` + `npm test`。测试启动本地 HTTP 服务，真实运行 `src/` 下的示例并检查请求路径、请求体、SSE 增量和函数结果回传，不访问 Google 云端，也不需要 Key。
