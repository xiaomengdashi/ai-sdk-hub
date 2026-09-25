import { Agent } from "@cursor/sdk";
import { cwd, model, readOnlyTools, resolveApiKey } from "./config.ts";

const agent = await Agent.create({
  name: "streaming-demo",
  apiKey: await resolveApiKey(),
  model,
  tools: readOnlyTools,
  local: { cwd },
});
console.log("agentId:", agent.agentId);

try {
  const run = await agent.send("读一下 package.json，说说这个项目怎么装、怎么跑。");
  console.log("runId:", run.id, "\n");

  // run.stream() 吐的是「整条消息」事件，靠 event.type 判别（SDKMessage 联合类型）
  for await (const event of run.stream()) {
    switch (event.type) {
      case "system":
        console.log(`[system] model=${event.model?.id} 内置工具 ${event.tools?.length ?? 0} 个`);
        break;
      case "thinking":
        console.log(`[thinking] ${event.text.replace(/\s+/g, " ").slice(0, 100)}`);
        break;
      case "assistant":
        for (const block of event.message.content) {
          if (block.type === "text") {
            console.log(`[assistant] ${block.text}`);
          } else {
            console.log(`[assistant→调用工具] ${block.name} ${JSON.stringify(block.input).slice(0, 100)}`);
          }
        }
        break;
      case "tool_call":
        console.log(`[tool_call] ${event.name} → ${event.status}`);
        break;
      case "task":
        console.log(`[task] ${event.status ?? ""} ${event.text ?? ""}`.trim());
        break;
      case "usage":
        console.log(`[usage] 输入 ${event.usage.inputTokens} / 输出 ${event.usage.outputTokens}`);
        break;
      case "status":
        console.log(`[status] ${event.status}${event.message ? ` ${event.message}` : ""}`);
        break;
      default:
        console.log(`[${event.type}]`);
    }
  }

  // 流走完之后，终态直接挂在 run 句柄上（不用再 await run.wait()）
  console.log("\n=== 终态 ===");
  console.log("  status：", run.status);
  console.log("  耗时：", run.durationMs, "ms");
  if (run.error) console.log("  错误：", run.error.code, run.error.message);
  if (run.usage) console.log("  合计 token：", run.usage.totalTokens);
} finally {
  agent.close();
}
