import { createSdkMcpServer, query, tool } from "@anthropic-ai/claude-agent-sdk";
import type { SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import { baseOptions } from "./config.ts";
import { printAssistant, printInit, printResult, printToolResults } from "./format.ts";

// tool() 是位置参数：tool(name, description, zodRawShape, handler)。
// 第三个参数是 zod raw shape（{ key: z.string() }），不是 z.object(...)；handler 返回 MCP 的 CallToolResult。
const fakeWeather: Record<string, { condition: string; temperatureC: number; wind: string }> = {
  上海: { condition: "晴", temperatureC: 26, wind: "东南风 2 级" },
  北京: { condition: "小雨", temperatureC: 19, wind: "北风 3 级" },
};

const getWeather = tool(
  "get_weather",
  "查询指定城市的当前天气（示例数据，非真实）",
  { city: z.string().describe("城市名，例如 上海") },
  async ({ city }) => {
    const w = fakeWeather[city] ?? { condition: "多云", temperatureC: 22, wind: "微风" };
    return { content: [{ type: "text", text: `${city}：${w.condition}，${w.temperatureC}°C，${w.wind}。` }] };
  },
);

// createSdkMcpServer() 把进程内工具包成一个 MCP server 实例，回调在本进程里跑，不另起子进程
const weather = createSdkMcpServer({ name: "weather", tools: [getWeather] });

const options = baseOptions({
  mcpServers: { weather },
  // 进程内工具暴露给模型的名字是 mcp__<server name>__<tool name>；不放进 allowedTools 就会走权限询问，
  // 无头模式下没人回答 = 被拒。init 消息的 mcp_servers 里能看到它挂上了没有。
  allowedTools: ["mcp__weather__get_weather"],
});

async function drain(q: AsyncIterable<SDKMessage>, title: string) {
  console.log(`\n=== ${title} ===`);
  for await (const message of q) {
    if (message.type === "system" && message.subtype === "init") printInit(message);
    else if (message.type === "assistant") printAssistant(message.message.content);
    else if (message.type === "user") printToolResults(message.message.content);
    else if (message.type === "result") {
      printResult(message);
      return message.session_id;
    }
  }
  throw new Error("流结束但没有 result 消息");
}

const sessionId = await drain(
  query({ prompt: "用 get_weather 工具分别查上海和北京的天气，然后对比一下哪个更暖和。", options }),
  "第一轮：让它调进程内工具",
);

// 第二轮：options.resume 带上第一轮的 session_id，历史由 CLI 从 ~/.claude/projects/ 里自己加载，不用自己拼 messages
await drain(
  query({
    prompt: "那这两个城市里更适合晾衣服的是哪个？一句话回答。",
    options: { ...options, resume: sessionId },
  }),
  "第二轮：resume 同一会话追问",
);
