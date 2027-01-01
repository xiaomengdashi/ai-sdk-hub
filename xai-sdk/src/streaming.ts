import { client, model } from "./client.ts";

// stream:true 时 create 立刻 resolve 成 ResponseStream，边生成边收事件。
// on("text") 收答案文本增量；on("reasoning") 收推理增量（推理模型先想后答）。
// done() 阻塞到流结束，resolve 出和非流式一样的完整 ModelResponse。
const stream = await client.responses.create({
  model,
  input: "写一首关于好奇机器人的四行短诗。",
  stream: true,
  // 推理模型默认 effort 下长答案可能要等很久才出第一个字；给 UI 流式输出时调低。
  reasoning: { effort: "low" },
});

console.log("=== 推理过程（stderr）===");
const response = await stream
  .on("reasoning", (text) => process.stderr.write(text))
  .on("text", (text) => process.stdout.write(text))
  .done();

console.log("\n\n=== 流结束后拿到的用量 ===");
console.log("total tokens:", response.usage.total_tokens);
console.log("status:", response.status);
