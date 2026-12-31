# Google Antigravity 官方 Python SDK 学习示例

Google 官方 `google-antigravity`（0.1.24）的学习示例，覆盖单轮对话、流式增量输出、自定义工具与 Hooks、基于 Pydantic 的结构化输出。SDK 内置编译好的 Runtime 二进制，通过 PyPI 安装 wheel 包。

官方包：[`google-antigravity`](https://pypi.org/project/google-antigravity/) · 仓库：<https://github.com/Google-Antigravity/antigravity-sdk-python>

## 前置条件

- Python 3.10+（`.python-version` 钉在 3.13，推荐配合 [uv](https://docs.astral.sh/uv/)）
- 以下任一模型后端：
  - Gemini Developer API：`GEMINI_API_KEY`
  - Vertex AI：`GOOGLE_GENAI_USE_VERTEXAI=true` + `GOOGLE_CLOUD_PROJECT` / `GOOGLE_CLOUD_LOCATION`
  - OpenAI 兼容端点：`OPENAI_BASE_URL` + `ANTIGRAVITY_MODEL`

## 快速开始

```bash
uv sync
cp .env.example .env      # 填入 GEMINI_API_KEY 或其它后端配置

uv run python -m src.quickstart         # 单轮对话与用量统计
uv run python -m src.streaming          # 流式增量输出
uv run python -m src.tools              # 自定义函数工具与 post_tool_call Hook
uv run python -m src.structured_output  # Pydantic response_schema 结构化输出
```

## 核心用法

```python
from google.antigravity import Agent, LocalAgentConfig

async with Agent(LocalAgentConfig(api_key="...")) as agent:
    response = await agent.chat("Hello!")
    print(await response.text())

    # 流式：直接异步迭代 response
    response = await agent.chat("写一首四行诗。")
    async for token in response:
        print(token, end="", flush=True)
```

- `src/config.py` 按 `.env` 构建 `LocalAgentConfig` 或 `LocalOpenAIAgentConfig`
- 工具直接注册 Python 函数（`tools=[add, multiply]`），Hook 用 `@hooks.post_tool_call`
- 结构化输出传 `response_schema=TechSummary`，用 `await response.structured_output()` 取结果

## 验证

`.venv/bin/python -m pytest -v` 跑 `tests/test_antigravity.py`：配置校验、SDK 实例化与全流程 Mock 测试，不需要外网和 Key。
