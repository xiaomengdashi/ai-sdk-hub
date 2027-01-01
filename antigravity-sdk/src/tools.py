"""Google Antigravity SDK 自定义工具与 Hook 示例。"""

from __future__ import annotations

import asyncio
from typing import Any, Callable

from google.antigravity import Agent, AgentConfig
import google.antigravity.hooks as hooks

from src.config import build_agent_config


def add(a: float, b: float) -> float:
    """计算两个数的和。"""
    return a + b


def multiply(a: float, b: float) -> float:
    """计算两个数的乘积。"""
    return a * b


@hooks.post_tool_call
def log_tool_result(data: Any) -> None:
    """记录每次工具调用结果（用于可观测性演示）。"""
    print(f"[hook:post_tool_call] {data}")


async def run_tools(
    prompt: str = "请先计算 3 + 7，再把结果乘以 2，最后告诉我最终答案。",
    config: AgentConfig | None = None,
    agent_factory: Callable[[AgentConfig], Agent] = Agent,
    log: Callable[[str], None] = print,
) -> str:
    """运行带自定义工具和 Hook 的 Agent 对话。"""
    resolved_config = config or build_agent_config(
        system_instructions="遇到数学计算时，务必调用提供的 add / multiply 工具完成计算。",
        tools=[add, multiply],
        hooks=[log_tool_result],
    )

    async with agent_factory(resolved_config) as agent:
        response = await agent.chat(prompt)
        text = await response.text()
        tool_calls = await response.tool_calls()

    log(text)
    if tool_calls:
        log(f"\n[tool_calls count] {len(tool_calls)}")
    return text


if __name__ == "__main__":
    asyncio.run(run_tools())
