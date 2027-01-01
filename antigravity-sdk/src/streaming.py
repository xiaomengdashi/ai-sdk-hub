"""Google Antigravity SDK 流式输出示例。"""

from __future__ import annotations

import asyncio
import sys
from typing import Callable

from google.antigravity import Agent, AgentConfig

from src.config import build_agent_config


async def run_streaming(
    prompt: str = "写一首关于探索星际的简短四行诗。",
    config: AgentConfig | None = None,
    agent_factory: Callable[[AgentConfig], Agent] = Agent,
    write: Callable[[str], object] = sys.stdout.write,
) -> str:
    """流式接收文本增量并拼接返回完整文本。"""
    resolved_config = config or build_agent_config()
    chunks: list[str] = []

    async with agent_factory(resolved_config) as agent:
        response = await agent.chat(prompt)
        async for token in response:
            write(token)
            chunks.append(token)
        write("\n")

        usage = await response.usage_metadata()
        if usage is not None:
            write(f"[usage] {usage}\n")

    return "".join(chunks)


if __name__ == "__main__":
    asyncio.run(run_streaming())
