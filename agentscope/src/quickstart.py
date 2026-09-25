"""最小可用：一个 Agent + reply()，跑两轮看上下文自动累积。"""

import asyncio

from agentscope.agent import Agent
from agentscope.message import UserMsg

from common import build_model


async def main() -> None:
    agent = Agent(
        name="Friday",
        system_prompt="你是一个乐于助人的助手，回答控制在两句话以内。",
        model=build_model(),
    )

    first = await agent.reply(
        UserMsg(name="user", content="用一句话解释什么是 agent harness。"),
    )
    print(f"[{first.name}] {first.get_text_content()}")
    if first.usage:
        print(
            f"  └ tokens: in={first.usage.input_tokens} "
            f"out={first.usage.output_tokens}",
        )

    # 不需要手动传历史：agent 自己维护 state.context，
    # 所以这里能正确理解「它」指的是上一轮提到的东西。
    second = await agent.reply(
        UserMsg(name="user", content="那它跟直接调 chat completion 有什么区别？"),
    )
    print(f"\n[{second.name}] {second.get_text_content()}")
    print(f"\n累计上下文消息数：{len(agent.state.context)}")


if __name__ == "__main__":
    asyncio.run(main())
