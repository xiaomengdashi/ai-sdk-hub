# Qoder Agent SDK 学习示例（TypeScript）

官方文档：<https://docs.qoder.com/zh/cli/sdk/overview>

Qoder Agent SDK 把驱动 Qoder 产品的 Agent Harness 开放为 SDK：`query()` 一次调用即可运行一个带工具（文件读写、终端、Grep 等）的生产级 Agent，支持流式输出、权限白名单、MCP、子 Agent、会话持久化等。

## 前置条件

- Node.js 24+（直接运行 `.ts` 无需编译。注意：入口用 `import.meta.main` 做守卫，该属性 Node 24 起才提供，Node 22/23 下脚本会**静默退出**、不报错）
- 一个 Qoder Personal Access Token（PAT）

## 快速开始

```bash
npm install

cp .env.example .env   # 填入你的 PAT（.env 已被 git 忽略）

npm run hello          # 只读问答，验证链路，不改任何文件
npm run quickstart     # 官方示例：分析代码库 + 写单测（会真的改文件！）
```

npm 脚本通过 `node --env-file-if-exists=.env` 自动加载 PAT；若直接 `node src/xxx.ts` 运行，需自行 `export QODER_PERSONAL_ACCESS_TOKEN=...`，否则会报 `AuthAccessTokenEnvVarError`。

## 目录

- `src/hello.ts` — 最小只读示例：`allowedTools: []` + `maxTurns: 1`，纯问答
- `src/quickstart.ts` — 官方快速开始：一次性 `query()` + 消费异步消息流
- `test/hello.test.mjs`、`test/quickstart.test.mjs` — 单元测试（`npm test` / `npm run test:coverage`）

## 核心模式（四步）

1. **描述任务**：`query({ prompt, options })`，可配 `cwd`、`model`、`systemPrompt`
2. **划定边界**：`allowedTools` 白名单 + `permissionMode` 权限模式
3. **消费消息流**：`for await` 解析 `assistant`（text / tool_use 块）与 `result`
4. **按需控制**：多轮传异步消息流、中断、查询状态

## 备注

- 认证只走环境变量 `QODER_PERSONAL_ACCESS_TOKEN`，切勿硬编码 PAT，也不要把真实 token 写进 `.env.example`
- `quickstart` 使用 `permissionMode: 'acceptEdits'`，嵌套 agent 会**自动修改当前目录的文件**（上次运行就重构了 `src/quickstart.ts` 并生成了 `test/`）；在真实仓库里跑要谨慎
- 长短期记忆等部分能力为 TypeScript 端独占（这也是本文件夹选 TS 的原因）
- 已安装版本：`@qoder-ai/qoder-agent-sdk@1.0.59`（2026-11-10 自 1.0.49 升级），导出与语法离线验证通过，示例代码零改动。升级当日实跑 `hello` 报 `access_token_invalid`：.env 里的 PAT 已失效，更新 PAT 后再跑
