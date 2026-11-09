# LangChain Deep Agents 学习示例（TypeScript）

官方文档：<https://docs.langchain.com/oss/javascript/deepagents/overview>
源码：<https://github.com/langchain-ai/deepagentsjs>（Python 版是另一个仓库 `langchain-ai/deepagents`）

Deep Agents 是 LangChain 的 **agent harness**：不让你从零拼 prompt / 工具 / 上下文管理，`createDeepAgent()` 直接给你一个能规划、能读写文件、能派子 agent 的可运行 agent，你只改需要改的部分。它编译出来就是一张 LangGraph 图，所以 streaming、checkpointer、LangSmith 追踪都能直接用。

> **包名坑**：npm 上的 `deepagentsjs` 是 `0.0.0` 占位包，真身叫 **`deepagents`**（仓库名才叫 deepagentsjs）。

## 前置条件

- Node.js 22.18+（直接跑 `.ts`，无需编译；类型擦除默认开启自 22.18）
- 一个 **支持 function calling** 的 OpenAI 兼容端点。deep agent 一轮任务会跑几十次工具调用，端点不会工具调用就只能当普通聊天用。

## 快速开始

```bash
npm install
```

编辑 `.env`（已被 git 忽略，填一次长期生效，不用每次 export）：

```bash
THIRD_PARTY_BASE_URL=https://api.deepseek.com/v1
THIRD_PARTY_API_KEY=你的key
THIRD_PARTY_MODEL=deepseek-chat
```

然后：

```bash
npm run quickstart    # 最小可用：自定义工具 + invoke
npm run filesystem    # 内置虚拟文件系统，跑完不留磁盘垃圾
npm run subagents     # task 工具委派子 agent，独立上下文窗口
```

npm script 里写的是 `node --env-file-if-exists=.env src/xxx.ts`，`.env` 会自动加载。

## 目录

- `src/quickstart.ts` — `createDeepAgent({ model, tools, systemPrompt })` + `invoke()`，并打印这轮真实调用过的工具序列
- `src/filesystem.ts` — 默认 `StateBackend`：文件活在 LangGraph 的 state 里，从 `result.files` 取；注释里给了换 `FilesystemBackend` 写真磁盘的写法
- `src/subagents.ts` — 自定义子 agent（自己的工具/模型/提示），主 agent 通过内置 `task` 工具委派
- `src/util.ts` — 三个示例共用：从环境变量造 `ChatOpenAI`、取最终回答文本、抽工具调用轨迹

## 核心 API

```ts
import { createDeepAgent } from "deepagents";

const agent = createDeepAgent({
  model: new ChatOpenAI({ model, apiKey, configuration: { baseURL } }), // 不传默认 claude-sonnet-4-5-20250929
  tools: [myTool],           // 追加，不会移除内置工具
  systemPrompt: "...",       // 字符串 = 前缀，见下方「坑」
  subagents: [mySubAgent],   // { name, description, systemPrompt?, tools?, model? }
  backend: new StateBackend(...), // 默认就是它；换 FilesystemBackend 才是真磁盘
});

const result = await agent.invoke({ messages: [{ role: "user", content: "..." }] });
// result.messages —— 完整轨迹；最后一条是回答
// result.files    —— 虚拟文件系统内容，{ 路径: { content: string[]（按行）, ... } }
```

### 内置工具（1.14.1 实测；1.16.3 离线核对注册名单未变）

| 类别 | 工具 |
| --- | --- |
| 文件系统 | `ls`、`read_file`、`write_file`、`edit_file`、`delete`、`glob`、`grep`、`execute` |
| 子 agent 委派 | `task` |
| 异步子 agent | `start_async_task`、`check_async_task`、`update_async_task`、`cancel_async_task`、`list_async_tasks` |

`execute`（跑 shell）只在 `LocalShellBackend` / sandbox backend 上存在；默认 `StateBackend` 下拿不到，所以**默认配置既碰不到你的磁盘，也执行不了命令**。

## 坑（1.14.1 核实；2026-11-10 升级 1.16.3 后离线复核仍成立）

1. **`systemPrompt` 传字符串是「前缀」，不是替换**。源码 `normalizeSystemPrompt()` 把 string / SystemMessage 一律当 `prefix`，harness 自带的 base prompt 仍然生效。想整段替换要传 `{ base: "..." }`。
2. **peer dependencies 要自己装齐**：`langchain`、`@langchain/core`、`@langchain/langgraph`、`@langchain/langgraph-checkpoint`、`@langchain/langgraph-sdk`、`langsmith`。npm 7+ 会自动装，yarn 必须手动加。
3. **`langsmith` 要钉在 `<0.10.0`**（本文件夹装的是 `0.9.0`）。装最新的 0.10.x 会跟 deepagents 的 peer 范围 `>=0.7.1 <0.10.0` 打架，npm 会报 ERESOLVE 警告。
4. **`createDeepAgent()` 是同步的**，返回 `ReactAgent`（已编译的 LangGraph 图），直接 `.invoke` / `.stream` 即可。官方 README 里写的 `await createDeepAgent(...)` 也能跑，但那个 await 是空转。
5. **官方 README 说有 `write_todos` 规划工具，1.14.1 / 1.16.3 的 JS bundle 里都没有注册**。`write_todos` 只出现在提示词文案中（1.16.3 的 "Plan Hygiene" 段落仍在提它），state 里也没有 `todos` 字段（实测只有 `messages` 和 `files`）。Python 版才有完整的 todo 中间件。
6. **模型也可以传字符串**（如 `"openai:gpt-4o-mini"`，走 `initChatModel` 解析），但接第三方端点还是显式 `new ChatOpenAI({ configuration: { baseURL } })` 更清楚。`ChatOpenAI` 也会读 `OPENAI_BASE_URL` / `OPENAI_API_BASE` 环境变量。

## 安全提示

Deep Agents 官方立场是 "trust the LLM"：agent 能做它的工具允许的一切。要设边界就在工具/backend 层设（限定 `rootDir`、配 `permissions`、用 sandbox backend），别指望模型自我约束。

## 可选：LangSmith 追踪

deep agent 的轨迹很长，看 LangSmith 比读日志直观。在 `.env` 里填：

```bash
LANGSMITH_TRACING=true
LANGSMITH_API_KEY=你的key
```

不填也能跑。

## 版本记录

- 2026-11-10 升级到 `deepagents@1.16.3`（自 1.14.1），配套 `langchain@1.6.3`、`@langchain/core@1.3.5`、`@langchain/openai@1.8.2`、`@langchain/langgraph@1.7.2`、`@langchain/langgraph-checkpoint@1.2.2`、`@langchain/langgraph-sdk@1.15.0`、`zod@4.6.7`；`langsmith` 按坑 3 保持 `0.9.0`。新增 peer `@langchain/anthropic` 是 optional，不用装。
- 升级验证：`createDeepAgent` 导出与三个示例语法离线通过；`normalizeSystemPrompt` 前缀语义、内置工具注册名单、`write_todos` 仅提示词文案三条翻 bundle 复核未变。示例代码零改动；三个脚本的 LLM 实跑待网关修复后补跑。
