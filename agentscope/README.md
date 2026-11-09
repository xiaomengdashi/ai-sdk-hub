# AgentScope 2.x 学习示例（Python）

官方文档：<https://docs.agentscope.io/latest/en/>
源码：<https://github.com/agentscope-ai/agentscope>（阿里通义实验室 SysML 团队，Apache-2.0）
PyPI：`agentscope`（本文件夹锁 2.0.11，要求 Python 3.11+）

AgentScope 是阿里的 agent 框架。**2.0 是一次彻底重写**：定位从「多 agent 编排库」变成了「production-ready 的 agent harness」——自带 ReAct 循环、内置编码工具（Bash / Read / Write / Edit / Glob / Grep）、权限系统 + 人工确认、上下文自动压缩、workspace 沙箱、中间件、A2A、FastAPI agent service。你只拼需要的部分。

> **最大的坑：网上绝大多数 AgentScope 教程是 1.x 的，照着抄一定 ImportError。** 见下方「坑 1」。

## 前置条件

- [uv](https://docs.astral.sh/uv/)（`brew install uv` 或 `curl -LsSf https://astral.sh/uv/install.sh | sh`）
- Python 3.11+。本文件夹用 `.python-version` 钉在 3.12，uv 会自己下载，不用你管
- 一个 **支持 function calling** 的 OpenAI 兼容端点（跑 `src/tools.py` 才需要）

## 快速开始

```bash
uv sync
```

编辑 `.env`（已被 git 忽略，填一次长期生效，不用每次 export）：

```bash
THIRD_PARTY_BASE_URL=https://api.deepseek.com/v1
THIRD_PARTY_API_KEY=你的key
THIRD_PARTY_MODEL=deepseek-chat
```

然后：

```bash
uv run python src/quickstart.py   # 最小可用：一个 Agent + 两轮 reply()
uv run python src/tools.py        # 自定义工具 + 流式事件，打印完整调用轨迹
```

`.env` 由 `src/common.py` 里的 `load_dotenv()` 自动加载（路径按 `__file__` 定位，从哪个目录跑都行）。

> AgentScope 是阿里的，所以对通义千问有**原生**支持，不必走 OpenAI 兼容层：
> `DashScopeChatModel(credential=DashScopeCredential(api_key=...), model="qwen-plus")`。
> 本文件夹为了跟 hub 里其他几个 TS 文件夹保持一致，统一用 `THIRD_PARTY_*` 三个变量。

## 目录

- `src/common.py` — 两个示例共用：加载 `.env`、按环境变量造 `OpenAIChatModel`
- `src/quickstart.py` — `Agent(name, system_prompt, model)` → `await agent.reply(UserMsg(...))`，跑两轮演示上下文自动累积
- `src/tools.py` — 自定义工具（`FunctionTool` 包普通 Python 函数）+ `reply_stream()` 逐事件打印调用轨迹

## 核心 API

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
    # 以下都可选：middlewares / state / offloader /
    # model_config / context_config / react_config / injection_config
)

reply = await agent.reply(UserMsg(name="user", content="..."))
reply.get_text_content()   # 纯文本
reply.usage                # token 用量
reply.structured_output    # 传了 structured_schema 才有
```

`Agent` 只有 4 个公开方法：`reply`（消费掉全部事件，返回最终 `Msg`）、`reply_stream`（逐个 yield 事件）、`observe`（只塞进上下文、不触发回复）、`compress_context`。

想边跑边看轨迹就用 `reply_stream(..., yield_final_msg=True)`，事件类型覆盖 `ToolCallStart/Delta/End`、`ToolResultStart/TextDelta/End`、`TextBlockDelta`、`ModelCallStart/End`、`RequireUserConfirm`、`ReplyEnd`。

交互式调试不必自己写循环，官方给了终端 UI（流式输出、工具确认、Ctrl+C 中断都替你处理好了）：

```python
from agentscope.console import launch_console
await launch_console(agent)
```

### 内置工具（2.0.8 实测，2.0.11 未重跑）

| 工具 | `is_read_only` |
| --- | --- |
| `Read`、`Glob`、`Grep` | ✅ 任何权限模式下自动放行 |
| `Bash`、`Write`、`Edit`、`PowerShell` | ❌ DEFAULT 模式下会要人工确认 |
| `TaskCreate`、`TaskGet`、`TaskList`、`TaskUpdate` | 任务/计划管理 |

工具执行环境由 `workspace` 抽象隔离，支持 local / Docker / Apple Container / Bubblewrap / E2B / OpenSandbox / Daytona / K8s（都在 extras 里，按需装）。

## 坑（2.0.8 实测；2026-11-10 升级 2.0.11 后关键条离线复核仍成立）

1. **1.x 的 API 全没了**。`ReActAgent`、`MsgHub`、`agentscope.memory`、`agentscope.session`、`service.toolkit` 在 2.0.8 里都不存在——主类改叫 `agentscope.agent.Agent`，会话状态归 `agentscope.state.AgentState`，长期记忆改由 middleware（`AgenticMemoryMiddleware` / `Mem0Middleware` / `ReMeMiddleware`）提供。搜到的教程先确认是不是 2.x。

2. **自定义工具默认权限是 ASK，不是 ALLOW**（2.0.11 翻 `check_permissions` 源码复核仍如此）。`FunctionTool.check_permissions()` 源码原话是 *"Custom function tools must be explicitly allowed by the user."*。实测在纯脚本里（没有 console）它**既不报错也不挂住**，而是直接结束这一轮：`finished_reason` 是 `None`，最终文本是 `I'm waiting for your permission or the external execution to finish.`，你的函数根本没被调用。两个解法：

   ```python
   FunctionTool(my_func, is_read_only=True)        # 走「只读快速通道」，所有模式自动放行
   FunctionTool(my_func, permission=PermissionDecision(   # 或显式放行
       behavior=PermissionBehavior.ALLOW, message="..."
   ))
   ```

3. **被拦下的调用可以恢复**。从 `RequireUserConfirmEvent` 里取出 `tool_calls`，包成 `ConfirmResult` 再喂回去：

   ```python
   resumed = await agent.reply(UserConfirmResultEvent(
       reply_id=parked.reply_id,
       confirm_results=[ConfirmResult(confirmed=True, tool_call=tc) for tc in parked.tool_calls],
   ))
   ```

   实测能正常跑完，`finished_reason` 变成 `completed`。权限模式一共 5 档，跟 Claude Code 一个套路：`DEFAULT` / `ACCEPT_EDITS` / `EXPLORE` / `BYPASS` / `DONT_ASK`，通过 `Agent(state=AgentState(permission_context=PermissionContext(mode=...)))` 设。

4. **别对事件字段写 `.value`**。`ToolResultEndEvent.state` 的类型标注是 `ToolResultState` 枚举，实测拿到的是裸字符串 `'success'`，写 `.value` 会 `AttributeError`。这些枚举都是 `StrEnum`，直接 f-string 插值两种情况都对。

5. **`Toolkit.get_tool_schemas()` 是 async**（1.x 是同步的），忘了 `await` 会拿到一个 coroutine 然后在 json 序列化时才炸。

6. **工具 schema 全自动，不用手写**。函数签名的类型标注 → `type` / `required`，Google 风格 docstring 的 `Args:` 段 → 每个参数的 `description`（靠 `docstring_parser`）。返回值是 `str` 就包成 `TextBlock`，是 dict/list 就 `json.dumps`，也可以自己返回 `ToolResponse` 或用 generator 做流式工具。

7. **上下文不用你管，但会被注入额外消息**。`agent.state.context` 自己累积，多轮对话不需要手动传历史。同时 `InjectionConfig.inject_runtime_state` 默认是 `True`，每轮会往上下文塞一条 runtime state——实测发给模型的 role 序列是 `system, user, user`，不是你以为的 `system, user`。想关掉传 `injection_config=InjectionConfig(inject_runtime_state=False)`。

8. **依赖很重**。`uv sync` 装完约 90 个包（2.0.8 时 94 个），含 uvicorn / starlette / python-socketio / OpenTelemetry 全家 / mcp / numpy / tree-sitter。FastAPI 那套 agent service 不在 base 里，要装 `agentscope[service]`。其他 extras 还有 `workspace-docker`、`rag`、`memory-mem0`、`realtime`、`a2a`、`full` 等。

9. **`OpenAICredential.id` 不用传**，会自动生成一个 uuid hex；`base_url` 挂在 credential 上（不是 model 上），由 `OpenAIChatModel` 透传给底层的 `AsyncOpenAI`。`formatter` 不传会自动选 `OpenAIChatFormatter`。

## 还没实测的部分

`structured_schema=`（传一个 Pydantic 类，结果落在 `reply.structured_output`）、`Pipeline` 多 agent 编排、`A2AAgent`、RAG / 长期记忆 middleware——这些只读了签名和文档，没跑过。

## 安全提示

内置的 `Bash` / `Write` / `Edit` 是真能改你磁盘和执行命令的，DEFAULT 模式下靠权限系统拦（要人工确认）。**别图省事直接上 `PermissionMode.BYPASS`**——那一档会把所有安全相关的 ASK（`rm -rf /`、写 `~/.bashrc`、命令注入特征等）直接跳过，只剩你自己配的 deny 规则当护栏，官方原话是「只用于沙箱环境或你完全信任 agent 时」。

无人值守的场景（定时任务、后台跑）用 `DONT_ASK`：它的不变式是永不返回 ASK，所有本该问用户的一律转成 DENY——注意这也意味着没显式放行的自定义工具会被直接拒掉，得配 `permission=` 或 allow 规则。真正的隔离还是要靠 `workspace-docker` 之类的沙箱。
