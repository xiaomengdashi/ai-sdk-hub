// Deep Agents quickstart：createDeepAgent() 直接给你一个「电池全含」的 agent harness，
// 内置 read_file/write_file/edit_file/ls/glob/grep（虚拟文件系统）、task（子 agent 委派）。
// 注意：JS 版并未注册 write_todos 规划工具，它只出现在提示词文案里（详见 README 坑 4）。
import { createDeepAgent } from "deepagents";
import { tool } from "langchain";
import { z } from "zod";
import { createModel, finalText, toolTrace } from "./util.ts";

const getWeather = tool(
  ({ city }) => `${city}：晴，26°C，东南风 2 级。`,
  {
    name: "get_weather",
    description: "查询指定城市的当前天气",
    schema: z.object({ city: z.string().describe("城市名，例如 东京") }),
  },
);

const agent = createDeepAgent({
  model: createModel(),
  // 这里的 tools 是「追加」，内置的文件系统/规划/委派工具不会被移除
  tools: [getWeather],
  // 注意：传字符串是往 base prompt 前面加前缀，不会替换 harness 自带的系统提示。
  // 想整段替换要传 { base: "..." }。
  systemPrompt: "你是一个天气助手，用中文回答，结论要简短。",
});

const result = await agent.invoke({
  messages: [
    { role: "user", content: "查一下东京和北京的天气，比较一下哪个更适合出门散步。" },
  ],
});

console.log("=== 最终回答 ===");
console.log(finalText(result.messages));
console.log("\n=== 本轮工具调用 ===");
console.log(toolTrace(result.messages).join(" → ") || "（没有调用工具）");
