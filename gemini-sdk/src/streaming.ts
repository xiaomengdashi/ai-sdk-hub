import { ai, model } from "./client.ts";

const stream = await ai.models.generateContentStream({
  model,
  contents: "写一句关于好奇机器人的话。",
});

let totalTokens: number | undefined;

for await (const chunk of stream) {
  process.stdout.write(chunk.text ?? "");
  totalTokens = chunk.usageMetadata?.totalTokenCount ?? totalTokens;
}

console.log("\n\n=== 流结束后拿到的用量 ===");
console.log("total:", totalTokens);
