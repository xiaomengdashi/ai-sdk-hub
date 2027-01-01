"""Google Antigravity SDK 结构化输出（Pydantic response_schema）示例。"""

from __future__ import annotations

import asyncio
from typing import Callable

from google.antigravity import Agent, AgentConfig
from pydantic import BaseModel, Field

from src.config import build_agent_config


class TechSummary(BaseModel):
    """结构化技术摘要模型。"""

    topic: str = Field(description="主题名称")
    summary: str = Field(description="一句话核心总结")
    key_features: list[str] = Field(description="核心特性列表（2-4 项）")


async def run_structured_output(
    prompt: str = "请总结 Google Antigravity SDK 的核心定位与特性。",
    config: AgentConfig | None = None,
    agent_factory: Callable[[AgentConfig], Agent] = Agent,
    log: Callable[[str], None] = print,
) -> TechSummary | None:
    """请求结构化 JSON 输出并解析为 Pydantic 模型。"""
    resolved_config = config or build_agent_config(
        response_schema=TechSummary,
    )

    async with agent_factory(resolved_config) as agent:
        response = await agent.chat(prompt)
        structured = await response.structured_output()
        if structured is None:
            raw_text = await response.text()
            log(f"未返回 structured_output，原始文本：\n{raw_text}")
            return None

    result = (
        structured
        if isinstance(structured, TechSummary)
        else TechSummary.model_validate(structured)
    )
    log(result.model_dump_json(indent=2))
    return result


if __name__ == "__main__":
    asyncio.run(run_structured_output())
