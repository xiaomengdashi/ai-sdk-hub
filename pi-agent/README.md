# Pi Coding Agent 学习示例（TypeScript）

官方文档：<https://pi.dev> · SDK 文档：<https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/sdk.md> · 仓库：`earendil-works/pi`

Pi 是一个极简、可扩展的终端 coding agent（作者 Mario Zechner / badlogic，libGDX 的作者；现由 Earendil Works 维护，maintainers 里还有 Armin Ronacher / mitsuhiko）。它和 `claude-agent-sdk`、`@cursor/sdk` 同属「harness 型」SDK：内置 `read / bash / edit / write` 等文件工具、session 持久化、skills/extensions 扩展系统，SDK 就是把这套 harness 嵌进你自己的 Node 进程。

**装包认准 `@earendil-works/pi-coding-agent`**（1.5.0，Node ≥22.19）。命名坑见文末踩点第 1 条。

本文件夹只连**第三方 OpenAI 兼容端点**（deepseek / dashscope / moonshot / openrouter / 本地 ollama 都行），不依赖任何官方云账号。

## 前置条件

- Node.js 22.19+（pi 的 engines 要求，比本仓库其它 SDK 都高；可直接运行 `.ts`，无需编译）
- 一个 OpenAI 兼容端点的 baseURL + API Key + 模型名

## 快速开始

```bash
npm install
```

把 `.env.example` 里的三个变量填进 `.env`（`.env` 已建好且被 git 忽略，直接编辑它即可），然后：

```bash
npm run models      # 列出 models.json 注册的模型 + 凭证校验通过的可用模型
npm run quickstart  # 在沙箱目录里真调内置工具（bash + read），流式输出 + 会话轨迹
npm run tools       # 自定义工具两步链（lookupTimezone → currentTime），关掉内置工具
npm run typecheck   # tsc --noEmit
```

`npm` script 里带了 `--env-file-if-exists=.env`，配置会自动加载，**不用手动 export**。命令行临时传的环境变量优先级高于 `.env`，想换一家供应商跑一次可以直接：

```bash
THIRD_PARTY_BASE_URL=https://api.deepseek.com/v1 THIRD_PARTY_MODEL=deepseek-chat npm run quickstart
```

## 目录

- `src/config.ts` — 从 `.env` 读端点配置，生成 `.pi-agent/models.json`（gitignored）并导出 `createPiSession()` / `logSessionEvents()`
- `src/models.ts` — `ModelRuntime` 注册表 vs 可用列表（会校验 `${ENV}` 插值能否解析出 key）
- `src/quickstart.ts` — `createAgentSession()` → `session.prompt()`，在 `sandbox/` 里跑内置工具
- `src/tools.ts` — `defineTool()` 定义工具 + `customTools` 直传，`noTools: "builtin"` 只留自定义工具

`.pi-agent/` 是本文件夹专属的 agentDir（pi 的模型配置放这里而不是项目 `.pi/`）；`sandbox/` 是 quickstart 的沙箱 playground，两者都 gitignored。

## 核心模式

自定义 OpenAI 兼容端点的入口是 agentDir 下的 `models.json`（`src/config.ts` 每次运行时生成）：

```json
{
  "providers": {
    "third-party": {
      "baseUrl": "https://gateway.example.com/v1",
      "api": "openai-completions",
      "apiKey": "${THIRD_PARTY_API_KEY}",
      "models": [{ "id": "deepseek-chat" }]
    }
  }
}
```

`apiKey` 支持 `${ENV}` 插值，真实 Key 不落盘，由 pi 启动后从 `process.env` 解析。

```ts
import { createAgentSession, defineTool, ModelRuntime, SessionManager } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";

const modelRuntime = await ModelRuntime.create({ authPath, modelsPath });
const { session } = await createAgentSession({
  agentDir,                                   // agentDir 决定 models.json / auth.json / 资源发现位置
  modelRuntime,
  model: modelRuntime.getModel("third-party", "deepseek-chat"),  // Model 对象，不是字符串
  cwd: sandboxDir,                            // 内置工具的工作目录
  sessionManager: SessionManager.inMemory(sandboxDir),  // 不传默认写 session 文件到磁盘
  noTools: "builtin",                         // 可选：关掉 read/bash/edit/write
  customTools: [defineTool({                  // 自定义工具直传，不用写 extension 文件
    name: "lookupTimezone",
    label: "查时区",
    description: "查城市所在的 IANA 时区",
    parameters: Type.Object({ city: Type.String() }),   // TypeBox，不是 zod
    execute: async (_toolCallId, { city }) => ({
      content: [{ type: "text", text: JSON.stringify({ city, timezone: TIMEZONES[city] ?? null }) }],
      details: {},
    }),
  })],
});

session.subscribe((event) => {                // 订阅要在 prompt 之前，否则错过流式事件
  if (event.type === "message_update" && event.assistantMessageEvent.type === "text_delta") {
    process.stdout.write(event.assistantMessageEvent.delta);
  } else if (event.type === "tool_execution_start") {
    console.log(`[tool] ${event.toolName}(${JSON.stringify(event.args)})`);
  }
});

await session.prompt("现在北京几点？");        // 整个 run（含工具循环）结束才 resolve
session.getLastAssistantText();               // 最终回答
session.state.messages;                       // 完整会话轨迹（含 thinking / toolCall / toolResult）
session.dispose();                            // 用完就关：abort、解绑事件、注销扩展
```

## 实测踩点

以下都是装 `@earendil-works/pi-coding-agent@0.87.1` 后翻 `.d.ts` / 官方源码 + 真跑验证过的（2026-11-10 升级 1.5.0：typecheck 零改动通过、`models` 实跑通过，`createAgentSession` / `ModelRuntime` / `SessionManager` / `defineTool` 导出与包内 docs/sdk.md 核对一致；quickstart / tools 的 LLM 实跑待网关修复后补跑）：

- **包名有两个大坑**。老 scope `@mariozechner/pi` 现在是 pi-mono 里的 **GPU pods 管理工具**（bin 叫 `pi-pods`，跟 coding agent 无关），别装；`@mariozechner/pi-agent` 停在 0.9.0（2025-11）没人更新。coding agent 本体已迁到 `@earendil-works/pi-coding-agent`，配套 `@earendil-works/pi-ai`（LLM 接口层）/ `pi-agent-core`（agent 循环）同版本号一起发。
- **Node 要求 ≥22.19**，engines 里钉死的；比本仓库其它 SDK 的 22.18 还高一点。
- **接第三方端点的唯一文件入口是 agentDir 下的 `models.json`**（默认 `~/.pi/agent/models.json`）。项目级 `.pi/` 目录只支持 settings / SYSTEM.md / extensions / skills / prompts，**不放 models.json**；想让示例自包含就用 `createAgentSession({ agentDir })` 或 `PI_CODING_AGENT_DIR` 把 agentDir 指到项目内。
- **`ModelRuntime.create` 不传 `authPath` 会读全局 `~/.pi/agent/auth.json`**：本机 `/login` 过的其它 provider 会全部混进「可用模型」列表（第一次实跑列出 11 个）。要隔离就显式传 `authPath` 指到项目内（本文件夹已这么干）。
- **`model` 选项要传 `Model` 对象**，不是 `'provider/id'` 字符串。对象从 `ModelRuntime.getModel(provider, id)` 拿；公开方法叫 `getModels()` / `getAvailable()`，源码里的 `getAllModels` / `getAllAvailable` 不在公开类型上。
- **自定义工具的参数 schema 是 TypeBox**（npm 包就叫 `typebox`，不是 `@sinclair/typebox` 也不是 zod），工具定义建议包一层官方的 `defineTool()`，否则传进 `customTools` 数组时类型推断会丢。`customTools` 可以直传，不必像老教程那样写 extension 文件再 `pi.registerTool()`。
- **session 事件的工具事件叫 `tool_execution_start / update / end`**；`tool_call / tool_result` 是 extension 系统里的事件名，别混。
- **`session.state.messages` 的联合类型非常宽**（assistant/user/toolResult 之外还有 bashExecution/compactionSummary 等），取 `content` 前先按 `role` 收窄，否则 typecheck 过不去。
- **不传 `sessionManager` 会把 session 写到磁盘**（JSONL 持久化，还带分支/compaction 状态机）。脚本式示例传 `SessionManager.inMemory(cwd)` 最省心。
- **流式输出必须先 `subscribe` 再 `prompt`**；`prompt()` 要等整个 run（含自动重试）结束才 resolve，中途插入新消息得用 `steer()` / `followUp()`，直接再 `prompt()` 会 reject。
- 相对 import 要带 `.ts` 后缀（`from "./config.ts"`），Node 只做类型擦除不做后缀推断——和本仓库其它文件夹一样。
