import { Agent } from "@cursor/sdk";
import { cwd, model, readOnlyTools, resolveApiKey } from "./config.ts";

// Agent.prompt = create + send 一轮 + close 的一发即走封装，返回 RunResult
const result = await Agent.prompt(
  "这个目录里有什么？挑 3 个最重要的文件，各用一句话说明它的职责。",
  {
    apiKey: await resolveApiKey(),
    model,
    tools: readOnlyTools,
    local: { cwd },
  },
);

console.log("=== 运行元信息 ===");
console.log("  run id：", result.id);
console.log("  status：", result.status);
console.log("  model：", result.model?.id ?? "(未返回)");
console.log("  耗时：", result.durationMs, "ms");
if (result.error) console.log("  错误：", result.error.code, result.error.message);

console.log("\n=== 回答 ===");
console.log(result.result ?? "(没有文本结果)");

if (result.usage) {
  const u = result.usage;
  console.log("\n=== token 用量 ===");
  console.log(
    `  输入 ${u.inputTokens} / 输出 ${u.outputTokens} / 缓存读 ${u.cacheReadTokens} / 缓存写 ${u.cacheWriteTokens} / 合计 ${u.totalTokens}`,
  );
}
