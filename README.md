# AI SDK Hub

多个 Agent SDK 与大模型官方 SDK 的学习示例合集。每个子目录是一个独立项目，运行方式和踩坑记录见各自的 README。

## Agent harness

自带 agent 循环和工具（读写文件、跑命令、搜索代码），你只给任务、划权限、收事件。

### [Claude Agent SDK](claude-agent-sdk/README.md)

Anthropic 官方的 TypeScript SDK，把 Claude Code 这个成品 coding agent 嵌进自己的 Node 进程：`query()` 拉起随包发布的 `claude` 子进程，带上 Read / Edit / Bash / Glob / Grep / Agent 等内置工具跑 agent loop，消息按 `system` / `assistant` / `user` / `result` 四类流回来。模型只能走 Claude Code 支持的凭证，子进程默认会读本机的 `~/.claude` 配置，想隔离要显式传参。示例覆盖列模型、一发即走、流式增量、进程内 MCP 工具、权限回调、hooks、子 agent、结构化输出和本地会话读写。

基于它做的完整应用 Claude Studio（浏览器 + Electron 桌面）已拆成独立仓库，不在本仓库里。

### [Cursor Agent SDK](cursor-agent-sdk/README.md)

把 Cursor 的 agent harness 嵌进自己的 Node 进程。模型推理走 Cursor 托管，代码执行可以放在本地目录，也可以放到 Cursor 的隔离 VM 里跑。`run.stream()` 给出完整的事件流（思考、输出、工具调用、子 agent、用量、生命周期），想要逐 token 的增量可以改用 `send()` 的回调。示例覆盖列模型、一发即走、流式事件、进程内自定义工具和同一会话的多轮追问。

### [Qoder Agent SDK](qoder-agent-sdk/README.md)

把驱动 Qoder 产品的 Agent Harness 开放成 SDK，一次 `query()` 调用就能跑起一个带文件读写、终端、Grep 等工具的 agent。用工具白名单和权限模式划定边界，消息流里能拿到模型的文本、工具调用和最终结果。示例是一个只读问答和一个会真的改文件的官方快速开始。

### [Pi Coding Agent](pi-agent/README.md)

极简、可扩展的终端 coding agent，自带 read / bash / edit / write 工具、session 持久化和 skills 扩展系统。模型通过 `models.json` 注册，可以接第三方 OpenAI 兼容端点（deepseek / dashscope / moonshot / openrouter / 本地 ollama 等），Key 用环境变量插值，不落盘。示例在沙箱目录里真调内置工具，看流式输出和会话轨迹；另一个示例关掉内置工具，只留自定义工具。

### [LangChain Deep Agents](deepagents/README.md)

`createDeepAgent()` 直接给出一个能规划、读写文件、派子 agent 的 agent，编译出来是一张 LangGraph 图，所以流式、checkpointer 和 LangSmith 追踪都能直接用。内置文件系统、shell 和子 agent 委派工具；默认配置下文件只存在于 LangGraph state 里，既碰不到磁盘也执行不了命令。示例覆盖自定义工具、虚拟文件系统和子 agent 委派。

### [AgentScope 2.x](agentscope/README.md)

阿里通义实验室的 agent 框架，2.0 重写后从多 agent 编排库变成了 production-ready 的 agent harness：自带 ReAct 循环、内置编码工具、权限系统、上下文压缩和 workspace 沙箱（可换 Docker、E2B、K8s 等后端）。`Agent` 只有 `reply`、`reply_stream`、`observe`、`compress_context` 四个公开方法。示例是最小 Agent 加自定义工具，用 `reply_stream()` 逐事件打印完整调用轨迹。

## Agent 编排框架

自己定义 Agent、工具和它们之间的转交关系，模型由你接。

### [OpenAI Agents SDK](openai-agents-sdk/README.md)

轻量多 Agent 编排框架：用 `Agent` 描述角色和指令，`run()` 跑一轮，Agent 之间用 handoffs 转交任务，支持工具、guardrails、会话状态和 tracing。工具用 `tool()` 加 zod 描述参数。默认走 OpenAI 的 Responses API，接第三方 OpenAI 兼容端点要切到 Chat Completions 并关掉 tracing，示例里两种写法都有。

## 统一接口层

一套 API 背后可以换任意供应商。

### [Vercel AI SDK](vercel-ai-sdk/README.md)

agent 能力是 `ai` 包里的 `ToolLoopAgent`：每一步调模型，有工具调用就执行，再带着结果进入下一步，直到模型不再要工具、工具需要人工批准，或撞上停止条件。示例用两个串成两步的本地工具跑出完整的 tool loop，分别演示非流式和流式。

## 模型厂商官方 SDK

模型厂商自己出的 SDK。

### [Gemini 官方 SDK](gemini-sdk/README.md)

Google 官方的 TypeScript SDK，走 Gemini 原生 REST 协议。示例覆盖模型列表、内容生成与 token 用量、流式输出和函数调用；函数调用需要自己执行本地函数，再把模型返回的 `functionCall` 和本地 `functionResponse` 放回对话。附带一组用本地假 Gemini API 的集成测试，不需要 Key 也不需要外网。

### [xAI 官方 SDK](xai-sdk/README.md)

xAI 官方的 TypeScript SDK，零运行时依赖，核心是 Responses API，另含图像/视频生成、Files、Batch、Voice 和 tokenizer。流式可以分别监听正文和推理过程。示例覆盖列模型与校验 Key、非流式、流式，以及用裸 JSON Schema 描述工具、手写 tool loop 的多轮调用。

### [Google Antigravity 官方 SDK](antigravity-sdk/README.md)

Google Antigravity 官方的 Python SDK，内置编译好的 Runtime 二进制。示例覆盖单轮对话与用量、流式增量输出、注册 Python 函数工具并挂 `post_tool_call` Hook，以及用 Pydantic schema 拿结构化输出。模型后端可以是 Gemini Developer API、Vertex AI 或 OpenAI 兼容端点，附带全流程 Mock 测试。
