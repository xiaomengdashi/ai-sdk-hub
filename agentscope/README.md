# AgentScope 2.x 学习示例（Python）

阿里通义实验室的 agent 框架。2.0 是一次彻底重写，定位从「多 agent 编排库」变成「production-ready 的 agent harness」：自带 ReAct 循环、内置编码工具、权限系统、上下文压缩和 workspace 沙箱。

官方文档：<https://docs.agentscope.io/latest/en/> · 源码：<https://github.com/agentscope-ai/agentscope>

## 前置条件

- [uv](https://docs.astral.sh/uv/)，Python 3.11+（`.python-version` 钉在 3.12，uv 会自己下载）
- 一个支持 function calling 的 OpenAI 兼容端点（跑 `src/tools.py` 才需要）

## 快速开始

```bash
uv sync
```

编辑 `.env`（已被 git 忽略，填一次长期生效）：

```bash
THIRD_PARTY_BASE_URL=https://api.deepseek.com/v1
THIRD_PARTY_API_KEY=你的key
THIRD_PARTY_MODEL=deepseek-chat
```

```bash
uv run python src/quickstart.py   # 最小可用：一个 Agent + 两轮 reply()
uv run python src/tools.py        # 自定义工具 + 流式事件，打印完整调用轨迹
```

`.env` 由 `src/common.py` 的 `load_dotenv()` 自动加载。通义千问有原生支持（`DashScopeChatModel`），这里为了和仓库里其他项目一致，统一用 `THIRD_PARTY_*` 三个变量。

## 核心用法

```python
from agentscope.agent import Agent
from agentscope.credential import OpenAICredential
from agentscope.model import OpenAIChatModel
from agentscope.message import UserMsg
from agentscope.tool import Toolkit, FunctionTool

agent = Agent(
    name="Friday",
    system_prompt="...",
    model=OpenAIChatModel(
        credential=OpenAICredential(api_key=..., base_url=...),  # 凭证和模型是两个对象
        model="deepseek-chat",
    ),
    toolkit=Toolkit(tools=[FunctionTool(my_func, is_read_only=True)]),
)

reply = await agent.reply(UserMsg(name="user", content="..."))
reply.get_text_content()   # 纯文本
reply.usage                # token 用量
```

`Agent` 只有 4 个公开方法：`reply`（返回最终 `Msg`）、`reply_stream`（逐个 yield 事件）、`observe`（只进上下文，不触发回复）、`compress_context`。

内置工具：`Read` / `Glob` / `Grep` 只读，任何权限模式自动放行；`Bash` / `Write` / `Edit` / `PowerShell` 在 DEFAULT 模式下要人工确认；另有 `TaskCreate` / `TaskGet` / `TaskList` / `TaskUpdate` 做任务管理。工具执行环境由 `workspace` 隔离，可换 Docker、E2B、K8s 等后端。

## 坑

1. **1.x 的 API 全没了。** `ReActAgent`、`MsgHub`、`agentscope.memory`、`agentscope.session` 在 2.x 里都不存在，主类改叫 `agentscope.agent.Agent`。网上搜到的教程先确认是不是 2.x。
2. **自定义工具默认权限是 ASK，不是 ALLOW。** 纯脚本里它既不报错也不挂住，而是直接结束这一轮，函数根本没被调用。解法：`FunctionTool(my_func, is_read_only=True)`，或显式传 `permission=PermissionDecision(behavior=PermissionBehavior.ALLOW, ...)`。
3. **被拦下的调用可以恢复。** 从 `RequireUserConfirmEvent` 取出 `tool_calls`，包成 `ConfirmResult` 喂回 `agent.reply()`，这一轮会接着跑完。
4. **别对事件字段写 `.value`。** `ToolResultEndEvent.state` 标注是枚举，实测拿到的是裸字符串 `'success'`，直接插值即可。
5. **`Toolkit.get_tool_schemas()` 是 async**（1.x 是同步的），忘了 `await` 会在序列化时才炸。
6. **工具 schema 全自动。** 类型标注决定 `type` / `required`，Google 风格 docstring 的 `Args:` 段决定参数说明，不用手写。
7. **上下文会多注入一条消息。** `InjectionConfig.inject_runtime_state` 默认 `True`，发给模型的 role 序列是 `system, user, user`；不想要就传 `inject_runtime_state=False`。
8. **依赖很重。** `uv sync` 装完约 90 个包；FastAPI agent service 要另装 `agentscope[service]`。

## 安全提示

内置的 `Bash` / `Write` / `Edit` 真能改磁盘、执行命令。别直接上 `PermissionMode.BYPASS`，它会跳过所有安全询问。无人值守用 `DONT_ASK`（本该问的一律拒绝），真正的隔离靠 `workspace-docker` 之类的沙箱。

## 还没实测

`structured_schema`（结构化输出）、`Pipeline` 多 agent 编排、`A2AAgent`、RAG / 长期记忆 middleware 只读过签名和文档，没跑过。
