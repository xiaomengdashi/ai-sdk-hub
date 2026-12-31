# LangChain Deep Agents 学习示例（TypeScript）

Deep Agents 是 LangChain 的 agent harness：`createDeepAgent()` 直接给你一个能规划、能读写文件、能派子 agent 的可运行 agent，你只改需要改的部分。它编译出来就是一张 LangGraph 图，所以 streaming、checkpointer、LangSmith 追踪都能直接用。

官方文档：<https://docs.langchain.com/oss/javascript/deepagents/overview> · 源码：<https://github.com/langchain-ai/deepagentsjs>

> **包名坑**：npm 上的 `deepagentsjs` 是 `0.0.0` 占位包，真身叫 `deepagents`。

## 前置条件

- Node.js 22.18+（直接跑 `.ts`，无需编译）
- 一个支持 function calling 的 OpenAI 兼容端点。一轮任务会跑几十次工具调用，端点不会工具调用就只能当普通聊天用。

## 快速开始

```bash
npm install
```

编辑 `.env`（已被 git 忽略，填一次长期生效）：

```bash
THIRD_PARTY_BASE_URL=https://api.deepseek.com/v1
THIRD_PARTY_API_KEY=你的key
THIRD_PARTY_MODEL=deepseek-chat
```

```bash
npm run quickstart    # 最小可用：自定义工具 + invoke
npm run filesystem    # 内置虚拟文件系统，跑完不留磁盘垃圾
npm run subagents     # task 工具委派子 agent，独立上下文窗口
```

npm script 里是 `node --env-file-if-exists=.env src/xxx.ts`，`.env` 自动加载。在 `.env` 里填 `LANGSMITH_TRACING=true` 和 `LANGSMITH_API_KEY` 可以开 LangSmith 追踪，不填也能跑。

## 核心用法

```ts
import { createDeepAgent } from "deepagents";

const agent = createDeepAgent({
  model: new ChatOpenAI({ model, apiKey, configuration: { baseURL } }),  // 不传默认 claude-sonnet-4-5-20250929
  tools: [myTool],              // 追加，不会移除内置工具
  systemPrompt: "...",          // 字符串 = 前缀，见「坑」
  subagents: [mySubAgent],      // { name, description, systemPrompt?, tools?, model? }
  backend: new StateBackend(),   // 默认就是它；换 FilesystemBackend 才是真磁盘
});

const result = await agent.invoke({ messages: [{ role: "user", content: "..." }] });
result.messages;   // 完整轨迹，最后一条是回答
result.files;      // 虚拟文件系统内容
```

内置工具：文件系统（`ls` / `read_file` / `write_file` / `edit_file` / `delete` / `glob` / `grep` / `execute`）、子 agent 委派（`task`）、异步子 agent（`start_async_task` 等）。`execute` 只在 `LocalShellBackend` / sandbox backend 上存在，所以**默认配置既碰不到你的磁盘，也执行不了命令**。

## 坑

1. **`systemPrompt` 传字符串是前缀，不是替换。** harness 自带的 base prompt 仍然生效；想整段替换要传 `{ base: "..." }`。
2. **`langsmith` 要钉在 `<0.10.0`**（本文件夹装 `0.9.0`）。装 0.10.x 会和 deepagents 的 peer 范围打架，npm 报 ERESOLVE。
3. **`createDeepAgent()` 是同步的**，返回已编译的 LangGraph 图，直接 `.invoke` / `.stream`。官方 README 里的 `await` 是空转。
4. **官方 README 说的 `write_todos` 规划工具，JS 版没有注册**，只出现在提示词文案里；完整的 todo 中间件只有 Python 版有。
5. **模型也可以传字符串**（如 `"openai:gpt-4o-mini"`），但接第三方端点还是显式 `new ChatOpenAI({ configuration: { baseURL } })` 更清楚。

## 安全提示

官方立场是 "trust the LLM"：agent 能做它的工具允许的一切。要设边界就在工具 / backend 层设（限定 `rootDir`、配 `permissions`、用 sandbox backend），别指望模型自我约束。

验证：`deepagents@1.16.3`，导出与三个示例语法离线通过，示例代码零改动；三个脚本的 LLM 实跑待网关修复后补跑。
