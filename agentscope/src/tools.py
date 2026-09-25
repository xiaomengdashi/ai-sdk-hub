"""自定义工具 + 流式事件：看清 ReAct 循环里真的调了什么。

AgentScope 2.x 里工具就是普通 Python 函数——类型标注变成 JSON Schema 的
type / required，Google 风格 docstring 的 Args: 变成每个参数的 description，
不用手写 schema。
"""

import asyncio

from agentscope.agent import Agent
from agentscope.event import (
    TextBlockDeltaEvent,
    ToolCallDeltaEvent,
    ToolCallEndEvent,
    ToolCallStartEvent,
    ToolResultEndEvent,
    ToolResultTextDeltaEvent,
)
from agentscope.message import Msg, UserMsg
from agentscope.permission import PermissionBehavior, PermissionDecision
from agentscope.tool import FunctionTool, Toolkit

from common import build_model

_FAKE_WEATHER = {
    "杭州": "26°C，晴，东南风 2 级",
    "北京": "19°C，多云，北风 3 级",
    "上海": "24°C，小雨，湿度 78%",
}

_notes: list[str] = []


def get_weather(city: str) -> str:
    """查询某个城市当前的天气。

    Args:
        city (str): 城市名，例如 "杭州"、"北京"。
    """
    return _FAKE_WEATHER.get(city, f"{city}：暂无数据")


def save_note(text: str) -> str:
    """把一条笔记存下来，供后续对话引用。

    Args:
        text (str): 要保存的笔记内容，一句话即可。
    """
    _notes.append(text)
    return f"已保存第 {len(_notes)} 条笔记"


def build_toolkit() -> Toolkit:
    return Toolkit(
        tools=[
            # is_read_only=True 命中权限引擎的「只读快速通道」，任何模式下都自动放行
            FunctionTool(get_weather, is_read_only=True),
            # 有副作用的工具必须显式给 permission。不给的话默认是 ASK，
            # 纯脚本里 reply 会停住等 UserConfirmResultEvent（详见 README 的坑 2）
            FunctionTool(
                save_note,
                permission=PermissionDecision(
                    behavior=PermissionBehavior.ALLOW,
                    message="示例工具，只往内存 list 里追加，放行。",
                ),
            ),
        ],
    )


async def main() -> None:
    toolkit = build_toolkit()

    print("自动生成的工具 schema：")
    for schema in await toolkit.get_tool_schemas():
        fn = schema["function"]
        required = ", ".join(fn["parameters"].get("required", []))
        print(f"  - {fn['name']}({required}) — {fn['description']}")

    agent = Agent(
        name="Friday",
        system_prompt=(
            "你是一个乐于助人的助手。需要天气信息时必须调用 get_weather，"
            "不要自己编造数据。得到结论后用 save_note 记一条一句话小结。"
        ),
        model=build_model(),
        toolkit=toolkit,
    )

    print("\n--- 开始 ---\n")
    tool_names: dict[str, str] = {}
    tool_args: dict[str, str] = {}

    async for event in agent.reply_stream(
        UserMsg(
            name="user",
            content="杭州和上海今天哪个更适合出门骑车？查完记一条笔记。",
        ),
        yield_final_msg=True,
    ):
        if isinstance(event, ToolCallStartEvent):
            tool_names[event.tool_call_id] = event.tool_call_name
            tool_args[event.tool_call_id] = ""
        elif isinstance(event, ToolCallDeltaEvent):
            tool_args[event.tool_call_id] += event.delta
        elif isinstance(event, ToolCallEndEvent):
            print(f"[调用] {tool_names[event.tool_call_id]} "
                  f"{tool_args[event.tool_call_id]}")
        elif isinstance(event, ToolResultTextDeltaEvent):
            print(f"[结果] {event.delta}")
        elif isinstance(event, ToolResultEndEvent):
            print(f"[状态] {event.state}\n")
        elif isinstance(event, TextBlockDeltaEvent):
            print(event.delta, end="", flush=True)
        elif isinstance(event, Msg):
            print(f"\n\n--- 结束（{event.finished_reason}）---")
            if event.usage:
                print(
                    f"tokens: in={event.usage.input_tokens} "
                    f"out={event.usage.output_tokens}",
                )

    print(f"内存里的笔记：{_notes}")


if __name__ == "__main__":
    asyncio.run(main())
