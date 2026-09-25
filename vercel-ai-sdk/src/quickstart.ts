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

const result = await agent.generate({
  prompt: "现在北京和纽约分别几点？两地相差几个小时？",
});

console.log("=== 最终回答 ===");
console.log(result.text);

console.log("\n=== agent 循环轨迹 ===");
for (const [i, step] of result.steps.entries()) {
  console.log(`\nstep ${i}（finishReason=${step.finishReason}）`);
  for (const call of step.toolCalls) {
    console.log(`  调用 ${call.toolName}`, call.input);
  }
  for (const res of step.toolResults) {
    console.log(`  返回 ${res.toolName}`, res.output);
  }
  if (step.text) console.log(`  文本 ${step.text}`);
}

console.log("\n=== token 用量 ===");
console.log(result.usage);
