"""统一加载环境变量并构造 Antigravity Agent 配置。"""

from __future__ import annotations

import os
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from google.antigravity import AgentConfig, LocalAgentConfig, LocalOpenAIAgentConfig


def load_project_env() -> None:
    """从当前项目根目录加载 .env（不覆盖已存在的环境变量）。"""
    env_path = Path(__file__).resolve().parent.parent / ".env"
    load_dotenv(dotenv_path=env_path, override=False)


def build_agent_config(**overrides: Any) -> AgentConfig:
    """根据环境变量构建 LocalAgentConfig 或 LocalOpenAIAgentConfig。

    优先级：
    1. OPENAI_BASE_URL -> LocalOpenAIAgentConfig（连接 OpenAI 兼容端点）
    2. GOOGLE_GENAI_USE_VERTEXAI / GOOGLE_GENAI_USE_ENTERPRISE -> LocalAgentConfig(vertex=True)
    3. GEMINI_API_KEY -> LocalAgentConfig(api_key=...)
    """
    load_project_env()

    model = overrides.pop("model", None) or os.environ.get("ANTIGRAVITY_MODEL") or None
    openai_base_url = os.environ.get("OPENAI_BASE_URL", "").strip()

    if openai_base_url:
        if not model:
            raise ValueError("使用 OPENAI_BASE_URL 时必须设置 ANTIGRAVITY_MODEL。")
        env_map = dict(overrides.pop("env", None) or {})
        if os.environ.get("OPENAI_API_KEY") and "OPENAI_API_KEY" not in env_map:
            env_map["OPENAI_API_KEY"] = os.environ["OPENAI_API_KEY"]
        return LocalOpenAIAgentConfig(
            base_url=openai_base_url,
            model=model,
            env=env_map or None,
            **overrides,
        )

    use_vertex = (
        os.environ.get("GOOGLE_GENAI_USE_VERTEXAI", "").lower() in {"1", "true", "yes"}
        or os.environ.get("GOOGLE_GENAI_USE_ENTERPRISE", "").lower() in {"1", "true", "yes"}
    )
    api_key = overrides.pop("api_key", None) or os.environ.get("GEMINI_API_KEY") or None

    if use_vertex:
        return LocalAgentConfig(
            vertex=True,
            project=os.environ.get("GOOGLE_CLOUD_PROJECT") or None,
            location=os.environ.get("GOOGLE_CLOUD_LOCATION") or None,
            api_key=api_key,
            model=model,
            **overrides,
        )

    if not api_key or api_key == "your-gemini-api-key-here":
        raise ValueError(
            "未检测到有效认证信息。请在 .env 中设置 GEMINI_API_KEY，"
            "或配置 Vertex AI / OPENAI_BASE_URL。"
        )

    return LocalAgentConfig(
        api_key=api_key,
        model=model,
        **overrides,
    )
