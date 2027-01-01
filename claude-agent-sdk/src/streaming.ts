import { query } from "@anthropic-ai/claude-agent-sdk";
import { baseOptions } from "./config.ts";
import { printInit, printResult, shorten } from "./format.ts";

// includePartialMessages: true 之后，除了整条 assistant 消息，还会先吐 type 'stream_event'，
// event 是 Anthropic Messages API 的原始流事件（message_start / content_block_delta / …）。
const q = query({
  prompt: "读一下 package.json，说说这个项目怎么装、怎么跑。",
  options: baseOptions({ includePartialMessages: true }),
});

let thinkingChars = 0;
let toolInput = "";

for await (const message of q) {
  if (message.type === "stream_event") {
    const { event } = message;
    switch (event.type) {
      case "content_block_start":
        if (event.content_block.type === "tool_use") {
          toolInput = "";
          console.log(`\n[调用工具] ${event.content_block.name} …`);
        }
        break;
      case "content_block_delta":
        if (event.delta.type === "text_delta") {
          process.stdout.write(event.delta.text); // 逐字打印
        } else if (event.delta.type === "thinking_delta") {
          thinkingChars += event.delta.thinking.length; // 思考只统计字数，不刷屏
        } else if (event.delta.type === "input_json_delta") {
          toolInput += event.delta.partial_json; // 工具入参也是分片到的，要自己拼
        }
        break;
      case "content_block_stop":
        if (toolInput) {
          console.log(`  入参 ${shorten(toolInput)}`);
          toolInput = "";
        }
        break;
      case "message_stop":
        process.stdout.write("\n");
        break;
    }
  } else if (message.type === "system" && message.subtype === "init") {
    printInit(message);
  } else if (message.type === "user") {
    // 流式模式下工具结果仍以 user 消息回流
    if (typeof message.message.content !== "string") {
      for (const block of message.message.content) {
        if (block.type === "tool_result") console.log(`  [tool_result] ${shorten(block.content, 160)}`);
      }
    }
  } else if (message.type === "result") {
    console.log(`\n（思考约 ${thinkingChars} 字）`);
    printResult(message);
  }
}
