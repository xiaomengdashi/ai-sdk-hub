"""共用工具：加载 .env、按环境变量构造 chat model。"""

import os
from pathlib import Path
from typing import Any

from dotenv import load_dotenv

from agentscope.credential import OpenAICredential
from agentscope.model import OpenAIChatModel

load_dotenv(Path(__file__).resolve().parent.parent / ".env")


def require_env(name: str) -> str:
    """读取必填环境变量，缺失时给出可操作的提示而不是 KeyError。"""
    value = os.environ.get(name, "").strip()
    if not value:
        raise SystemExit(
            f"缺少 {name}。请在本文件夹的 .env 里填写"
            "（没有 .env 就从 .env.example 复制一份）。",
        )
    return value


def build_model(**kwargs: Any) -> OpenAIChatModel:
    """接任意 OpenAI 兼容端点。

    AgentScope 2.x 把「凭证」和「模型」拆成了两个对象：base_url 挂在
    OpenAICredential 上，再由 OpenAIChatModel 透传给底层的 AsyncOpenAI。
    formatter 不传会自动选 OpenAIChatFormatter。
    """
    return OpenAIChatModel(
        credential=OpenAICredential(
            api_key=require_env("THIRD_PARTY_API_KEY"),
            base_url=require_env("THIRD_PARTY_BASE_URL"),
        ),
        model=require_env("THIRD_PARTY_MODEL"),
        **kwargs,
    )
