import { ai, model } from "./client.ts";

const response = await ai.models.generateContent({
  model,
  contents: "用一句话解释为什么天空是蓝色的。",
});

console.log("=== 回答 ===");
console.log(response.text);

console.log("\n=== 元信息 ===");
console.log("model:", response.modelVersion);
console.log("finishReason:", response.candidates?.[0]?.finishReason);

console.log("\n=== token 用量 ===");
console.log("input:", response.usageMetadata?.promptTokenCount);
console.log("output:", response.usageMetadata?.candidatesTokenCount);
console.log("total:", response.usageMetadata?.totalTokenCount);
