import { client, model } from "./client.ts";

// 最简一发：responses.create 默认在底层走流式，resolve 时拿到完整 ModelResponse。
// 想要 plain JSON 请求体可显式传 stream:false（见 README「流式」节）。
const response = await client.responses.create({
  model,
  input: "用一句话解释为什么天空是蓝色的。",
});

console.log("=== 回答 ===");
console.log(response.toText());

console.log("\n=== 元信息 ===");
console.log("model:", response.model);
console.log("status:", response.status);

console.log("\n=== token 用量 ===");
console.log("input:", response.usage.input_tokens);
console.log("output:", response.usage.output_tokens);
console.log("total:", response.usage.total_tokens);
console.log("reasoning:", response.usage.output_tokens_details.reasoning_tokens);
