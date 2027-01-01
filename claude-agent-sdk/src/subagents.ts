import { query } from "@anthropic-ai/claude-agent-sdk";
import { baseOptions } from "./config.ts";
import { printAssistant, printInit, printResult, printToolResults } from "./format.ts";

// agents 里定义子 agent，主 agent 通过内置的 Agent 工具委派（注意工具名是 Agent，不是 Task）。
// 每个子 agent 有自己的 prompt、工具白名单和上下文窗口，跑完把最终回复交回主 agent。
const q = query({
  prompt: "并行派两个子 agent：一个看 package.json 总结依赖和脚本，一个看 README.md 总结这个项目是干嘛的；然后你把两份结果合并成一段话。",
  options: baseOptions({
    tools: ["Read", "Glob", "Agent"],
    allowedTools: ["Agent"],
    agents: {
      "pkg-explorer": {
        description: "读取 package.json，总结脚本和依赖",
        prompt: "你是依赖分析员。只读 package.json，用中文回答，不超过 5 行。",
        tools: ["Read"],
      },
      "readme-explorer": {
        description: "读取 README.md，总结项目用途",
        prompt: "你是文档分析员。只读 README.md，用中文回答，不超过 5 行。",
        tools: ["Read"],
      },
    },
  }),
});

for await (const message of q) {
  if (message.type === "system" && message.subtype === "init") printInit(message);
  else if (message.type === "assistant") printAssistant(message.message.content);
  else if (message.type === "user") printToolResults(message.message.content);
  else if (message.type === "result") printResult(message);
}
