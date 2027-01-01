"""Google Antigravity SDK 快速开始示例：单轮对话与用量统计。"""

from __future__ import annotations

import asyncio
from typing import Callable

from google.antigravity import Agent, AgentConfig

from src.config import build_agent_config


async def run_quickstart(
    prompt: str = "用一句话解释什么是 Agentic AI，并给出一个典型应用场景。",
    config: AgentConfig | None = None,
    agent_factory: Callable[[AgentConfig], Agent] = Agent,
    log: Callable[[str], None] = print,
) -> str:
    """运行单轮对话并返回文本响应。"""
    resolved_config = config or build_agent_config(
        system_instructions="你是一个简洁、准确的技术助手，请用中文回答。",
    )

    async with agent_factory(resolved_config) as agent:
        response = await agent.chat(prompt)
        text = await response.text()
        usage = await response.usage_metadata()
        stop_reason = await response.stop_reason()

    log(text)
    if usage is not None:
        log(f"\n[usage] {usage}")
    if stop_reason is not None:
        log(f"[stop_reason] {stop_reason}")
    return text


if __name__ == "__main__":
    asyncio.run(run_quickstart())
