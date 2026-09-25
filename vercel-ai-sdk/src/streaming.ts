import { ToolLoopAgent, isStepCount } from "ai";
import { model } from "./model.ts";
import { instructions, tools } from "./tools.ts";

const agent = new ToolLoopAgent({
  id: "time-agent",
  instructions,
  model,
  tools,
  stopWhen: isStepCount(6),
});

const result = await agent.stream({
  prompt: "现在北京和纽约分别几点？两地相差几个小时？",
});

// fullStream 能同时拿到文本增量和工具事件；只想要文本的话直接 for await result.textStream 更省事
for await (const part of result.fullStream) {
  switch (part.type) {
    case "text-delta":
      process.stdout.write(part.text);
      break;
    case "tool-call":
      console.log(`\n[调用工具] ${part.toolName}`, part.input);
      break;
    case "tool-result":
      console.log(`[工具返回] ${part.toolName}`, part.output);
      break;
    case "finish":
      // v7 的 finish 事件叫 totalUsage，不是 usage
      console.log(`\n\n[结束] finishReason=${part.finishReason}`, part.totalUsage);
      break;
  }
}
