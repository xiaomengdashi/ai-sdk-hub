# OpenAI Agents SDK 学习示例（TypeScript）

官方文档：<https://developers.openai.com/api/docs/guides/agents/sdk>

OpenAI Agents SDK 是一个轻量多 Agent 编排框架：用 `Agent` 描述角色与指令，用 `run()` 跑一轮对话，Agent 之间可以通过 handoffs 互相转交任务，并支持工具调用、guardrails、会话状态与 tracing。

## 前置条件

- Node.js 24+（可直接运行 `.ts`，无需编译；`src/third-party-model.ts` 用 `import.meta.main` 做入口守卫，该属性 Node 24 起才提供，Node 22/23 下会静默退出、不报错）
- 一个 OpenAI API Key

## 快速开始

凭证写在 `.env` 里，不用手动 export：

```bash
npm install

cp .env.example .env      # .env 已被 git 忽略，只在本机存在
# 编辑 .env，填入 OPENAI_API_KEY

npm run quickstart
```

两个 npm script 都带 `--env-file-if-exists=.env`，Node 会在启动时自动加载 `.env`（已实测：带 flag 时四个变量都是 `string`，不带时是 `undefined`）。

## 目录

- `src/quickstart.ts` — 官方快速开始示例：定义一个 `Agent` 并用 `run()` 拿到 `result.finalOutput`
- `src/third-party-model.ts` — 把模型换成第三方 OpenAI 兼容端点（自定义 baseURL + API Key）
- `.env` — 真实凭证，本机专用，已被 git 忽略
- `.env.example` — 变量模板，进 git，不含任何真实值

## 接第三方大模型（OpenAI 兼容端点）

端点与凭证全部写在 `.env` 里，代码中不出现任何密钥：

```bash
# .env
THIRD_PARTY_BASE_URL=https://api.deepseek.com/v1
THIRD_PARTY_API_KEY=你的key
THIRD_PARTY_MODEL=deepseek-chat
```

```bash
npm run third-party
```

`.env` 里已列好 DeepSeek / 阿里百炼 / Moonshot / OpenRouter / Ollama 的 baseURL 供直接照抄（注意多数要带 `/v1` 后缀）。三个变量任一为空时，脚本会在发出任何网络请求前就报错退出。

`src/third-party-model.ts` 里两种写法，按作用域选：

1. **改全局默认** `withGlobalDefaults()` — `setOpenAIAPI("chat_completions")` + `setDefaultOpenAIClient(new OpenAI({ baseURL, apiKey }))`，此后进程内所有用字符串模型名的 Agent 都走这家。
2. **只换单个 Agent** `withPerAgentModel()` — `model: new OpenAIChatCompletionsModel(new OpenAI({ baseURL, apiKey }), 模型名)`，其余 Agent 仍走 OpenAI 官方，适合多家混用。

想让整个项目都指向第三方而一行代码不改，也可以只在 `.env` 里设 `OPENAI_BASE_URL` 和 `OPENAI_API_KEY`：`openai` 客户端会自己读这两个变量（已实测）。但 `setOpenAIAPI("chat_completions")` 这一步省不掉，它没有对应的环境变量开关。

三个实测踩点：

- **必须切 Chat Completions**：SDK 默认走 OpenAI 的 Responses API（`DEFAULT_OPENAI_API = "responses"`），而绝大多数第三方端点只兼容 Chat Completions，不切会直接报错。
- **关掉 tracing**：`setTracingDisabled(true)`。trace 默认回传 OpenAI 平台，用第三方 key 必然失败。
- **`run()` 不接受 `runConfig`**：0.21.0 复核仍成立——`SharedRunOptions` 里没有这个字段（`runConfig` 只出现在 agent-as-tool 的选项里，别混），网上大量示例已过期。想把 provider 限定在单次运行范围内，改用 `new Runner({ modelProvider: new OpenAIProvider({ apiKey, baseURL, useResponses: false }), tracingDisabled: true })`，然后 `runner.run(agent, prompt)`。

## 核心模式（四步）

1. **定义 Agent**：`new Agent({ name, instructions, model })`
2. **扩展能力**：`tools`（配 `zod` 描述参数）+ `handoffs`（转交给其他专职 Agent）
3. **运行**：`await run(agent, prompt)`
4. **读结果**：`result.finalOutput`、`result.lastAgent`

## 备注

- 认证只走 `.env`（已被 git 忽略，勿提交），切勿把密钥硬编码进代码
- 官方文档同时提供 Python 版（`pip install openai-agents`），本文件夹选 TypeScript 以便与 hub 里的 `qoder-agent-sdk/` 对比
- 没有名为 `chatgpt-agent-sdk` 的公开包（npm / PyPI / GitHub 均无），OpenAI 官方的 Agent SDK 就是本文件夹这个 `@openai/agents`
- 已安装版本：`@openai/agents@0.21.0`、`openai@7.54.0`、`zod@4.6.7`（2026-11-10 自 0.18.0 / 7.23.0 / 4.6.5 升级）。`Agent` / `run` / `setOpenAIAPI` / `setTracingDisabled` / `Runner` / `OpenAIProvider` 导出与示例语法离线验证通过，代码零改动；LLM 实跑待网关修复后补跑
