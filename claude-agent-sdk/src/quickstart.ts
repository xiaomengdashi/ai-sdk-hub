import { query } from "@anthropic-ai/claude-agent-sdk";
import { baseOptions } from "./config.ts";
import { printAssistant, printInit, printResult, printToolResults } from "./format.ts";

// query() 是核心入口：给一个 prompt，返回 AsyncGenerator<SDKMessage>，一直迭代到 type 'result' 为止。
// 每个 turn = 一次 query()；prompt 是字符串时就是最简单的一发即走。
const q = query({
  prompt: "这个目录里有什么？挑 3 个最重要的文件，各用一句话说明它的职责。",
  options: baseOptions({ title: "claude-agent-sdk-quickstart" }),
});

for await (const message of q) {
  switch (message.type) {
    case "system":
      // type 'system' 下有二十多种 subtype，只有 init 那条是运行环境信息
      if (message.subtype === "init") printInit(message);
      break;
    case "assistant":
      // 一条 assistant 消息的 message.content 里可能是文本块，也可能是 tool_use 块
      printAssistant(message.message.content);
      break;
    case "user":
      // 工具执行结果以 user 消息（tool_result 块）回流给模型，这是 agent loop 的「下半场」
      printToolResults(message.message.content);
      break;
    case "result":
      printResult(message);
      console.log("  session_id（可用 resume 接着聊）：", message.session_id);
      break;
    default:
      console.log(`[${message.type}]`);
  }
}
