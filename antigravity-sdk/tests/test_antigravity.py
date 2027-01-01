"""antigravity-sdk 学习示例单元测试与配置校验。"""

from __future__ import annotations

import asyncio
from typing import Any

import pytest
from google.antigravity import Agent, LocalAgentConfig, LocalOpenAIAgentConfig

from src.config import build_agent_config
from src.quickstart import run_quickstart
from src.streaming import run_streaming
from src.structured_output import TechSummary, run_structured_output
from src.tools import add, multiply, run_tools


class _FakeResponse:
    def __init__(
        self,
        *,
        text: str = "",
        chunks: list[str] | None = None,
        usage: dict[str, int] | None = None,
        stop_reason: str | None = "STOP",
        tool_calls: list[dict[str, Any]] | None = None,
        structured: Any = None,
    ) -> None:
        self._text = text
        self._chunks = chunks or ([text] if text else [])
        self._usage = usage
        self._stop_reason = stop_reason
        self._tool_calls = tool_calls or []
        self._structured = structured

    def __aiter__(self):
        async def _gen():
            for chunk in self._chunks:
                yield chunk

        return _gen()

    async def text(self) -> str:
        return self._text

    async def usage_metadata(self) -> dict[str, int] | None:
        return self._usage

    async def stop_reason(self) -> str | None:
        return self._stop_reason

    async def tool_calls(self) -> list[dict[str, Any]]:
        return self._tool_calls

    async def structured_output(self) -> Any:
        return self._structured


class _FakeAgent:
    def __init__(self, config: Any, response: _FakeResponse) -> None:
        self.config = config
        self._response = response
        self.prompts: list[str] = []

    async def __aenter__(self) -> _FakeAgent:
        return self

    async def __aexit__(self, exc_type: Any, exc: Any, tb: Any) -> None:
        return None

    async def chat(self, prompt: str) -> _FakeResponse:
        self.prompts.append(prompt)
        return self._response


def test_build_agent_config_gemini_key(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("GEMINI_API_KEY", "test-gemini-key")
    monkeypatch.delenv("OPENAI_BASE_URL", raising=False)
    monkeypatch.delenv("GOOGLE_GENAI_USE_VERTEXAI", raising=False)
    monkeypatch.delenv("GOOGLE_GENAI_USE_ENTERPRISE", raising=False)
    monkeypatch.setenv("ANTIGRAVITY_MODEL", "gemini-4-hydrogen")

    cfg = build_agent_config()
    assert isinstance(cfg, LocalAgentConfig)
    assert cfg.api_key == "test-gemini-key"
    assert cfg.model == "gemini-4-hydrogen"


def test_build_agent_config_vertex(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("OPENAI_BASE_URL", raising=False)
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.setenv("GOOGLE_GENAI_USE_VERTEXAI", "true")
    monkeypatch.setenv("GOOGLE_CLOUD_PROJECT", "demo-proj")
    monkeypatch.setenv("GOOGLE_CLOUD_LOCATION", "us-central1")

    cfg = build_agent_config()
    assert isinstance(cfg, LocalAgentConfig)
    assert cfg.vertex is True
    assert cfg.project == "demo-proj"
    assert cfg.location == "us-central1"


def test_build_agent_config_openai_compat(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("OPENAI_BASE_URL", "http://localhost:11434/v1")
    monkeypatch.setenv("OPENAI_API_KEY", "sk-local")
    monkeypatch.setenv("ANTIGRAVITY_MODEL", "qwen3:8b")

    cfg = build_agent_config()
    assert isinstance(cfg, LocalOpenAIAgentConfig)
    assert cfg.base_url == "http://localhost:11434/v1"
    assert cfg.model == "qwen3:8b"
    assert cfg.env == {"OPENAI_API_KEY": "sk-local"}


def test_build_agent_config_requires_credentials(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.delenv("OPENAI_BASE_URL", raising=False)
    monkeypatch.delenv("GOOGLE_GENAI_USE_VERTEXAI", raising=False)
    monkeypatch.delenv("GOOGLE_GENAI_USE_ENTERPRISE", raising=False)
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)

    with pytest.raises(ValueError, match="GEMINI_API_KEY"):
        build_agent_config()


def test_real_agent_instantiation() -> None:
    cfg = LocalAgentConfig(api_key="dummy-key", tools=[add, multiply])
    agent = Agent(cfg)
    assert agent.is_started is False


def test_math_tools() -> None:
    assert add(3, 7) == 10
    assert multiply(10, 2) == 20


def test_run_quickstart() -> None:
    logs: list[str] = []
    cfg = LocalAgentConfig(api_key="dummy-key")
    fake_resp = _FakeResponse(text="Agentic AI 是能够自主规划并执行任务的智能体系统。", usage={"total_tokens": 42})

    result = asyncio.run(
        run_quickstart(
            prompt="hello",
            config=cfg,
            agent_factory=lambda c: _FakeAgent(c, fake_resp),  # type: ignore[arg-type,return-value]
            log=logs.append,
        )
    )
    assert "Agentic AI" in result
    assert any("total_tokens" in line for line in logs)


def test_run_streaming() -> None:
    chunks_written: list[str] = []
    cfg = LocalAgentConfig(api_key="dummy-key")
    fake_resp = _FakeResponse(chunks=["星际", "航行", "开启。"], usage={"total_tokens": 12})

    result = asyncio.run(
        run_streaming(
            prompt="poem",
            config=cfg,
            agent_factory=lambda c: _FakeAgent(c, fake_resp),  # type: ignore[arg-type,return-value]
            write=chunks_written.append,
        )
    )
    assert result == "星际航行开启。"
    assert chunks_written[:3] == ["星际", "航行", "开启。"]


def test_run_tools() -> None:
    logs: list[str] = []
    cfg = LocalAgentConfig(api_key="dummy-key", tools=[add, multiply])
    fake_resp = _FakeResponse(
        text="3 + 7 = 10，再乘以 2 得到 20。",
        tool_calls=[{"name": "add"}, {"name": "multiply"}],
    )

    result = asyncio.run(
        run_tools(
            config=cfg,
            agent_factory=lambda c: _FakeAgent(c, fake_resp),  # type: ignore[arg-type,return-value]
            log=logs.append,
        )
    )
    assert "20" in result
    assert any("[tool_calls count] 2" in line for line in logs)


def test_run_structured_output() -> None:
    logs: list[str] = []
    cfg = LocalAgentConfig(api_key="dummy-key", response_schema=TechSummary)
    fake_resp = _FakeResponse(
        structured={
            "topic": "Google Antigravity SDK",
            "summary": "用于构建安全、有状态 AI 智能体的官方 Python SDK。",
            "key_features": ["内置 Runtime", "工具调用与 Hooks", "结构化输出"],
        }
    )

    result = asyncio.run(
        run_structured_output(
            config=cfg,
            agent_factory=lambda c: _FakeAgent(c, fake_resp),  # type: ignore[arg-type,return-value]
            log=logs.append,
        )
    )
    assert isinstance(result, TechSummary)
    assert result.topic == "Google Antigravity SDK"
    assert len(result.key_features) == 3
