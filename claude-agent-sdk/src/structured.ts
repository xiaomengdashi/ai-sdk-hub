import { query } from "@anthropic-ai/claude-agent-sdk";
import { baseOptions } from "./config.ts";
import { printInit, printResult } from "./format.ts";

// outputFormat 传 JSON Schema 后，CLI 会逼模型按 schema 输出，结果挂在 result 消息的 structured_output 上（已解析的对象）。
// schema 必须是 object 类型、带 required / additionalProperties: false，约束越紧越稳。
const q = query({
  prompt: "看看这个目录，按给定的 schema 总结这个项目。",
  options: baseOptions({
    tools: [],
    outputFormat: {
      type: "json_schema",
      schema: {
        type: "object",
        properties: {
          name: { type: "string", description: "项目名" },
          kind: { type: "string", enum: ["app", "library", "example", "other"], description: "项目类型" },
          summary: { type: "string", description: "一句话说明" },
          scripts: { type: "array", items: { type: "string" }, description: "package.json 里可运行的 npm script" },
        },
        required: ["name", "kind", "summary", "scripts"],
        additionalProperties: false,
      },
    },
  }),
});

let structured: unknown;
for await (const message of q) {
  if (message.type === "system" && message.subtype === "init") printInit(message);
  else if (message.type === "result") structured = printResult(message);
  else if (message.type === "assistant") {
    // 结构化输出模式下 assistant 的文本就是一段 JSON
    for (const block of message.message.content) {
      if (block.type === "text") console.log(`[assistant 原文] ${block.text.slice(0, 200)}${block.text.length > 200 ? "…" : ""}`);
    }
  }
}

console.log("\n=== structured_output（已解析）===");
console.log(JSON.stringify(structured, null, 2));
const typed = structured as { name: string; kind: string; summary: string; scripts: string[] } | undefined;
if (typed) console.log(`\n直接当对象用：${typed.name} 是一个 ${typed.kind}，有 ${typed.scripts.length} 个 script`);
