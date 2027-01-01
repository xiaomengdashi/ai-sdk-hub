import type { SDKAssistantMessage, SDKMessage, SDKResultMessage, SDKUserMessage } from "@anthropic-ai/claude-agent-sdk";

export function shorten(value: unknown, max = 100): string {
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

// type 'system' 的消息有二十多种 subtype，只有 subtype 'init' 那条才是运行环境信息
export type InitMessage = Extract<SDKMessage, { subtype: "init" }>;

// 每次 query 的第一条消息：交代这轮会话的运行环境
export function printInit(init: InitMessage) {
  console.log("=== 运行元信息 ===");
  console.log("  session：", init.session_id);
  console.log("  model：", init.model);
  console.log("  cwd：", init.cwd);
  console.log("  权限模式：", init.permissionMode);
  console.log("  凭证来源：", init.apiKeySource);
  console.log("  内置工具：", init.tools.join("、"));
  if (init.mcp_servers.length) {
    console.log("  MCP：", init.mcp_servers.map((s) => `${s.name}(${s.status})`).join("、"));
  }
  console.log();
}

// 流的最后一条消息：type 'result'。错误臂没有 result / structured_output 字段，只有 errors[]
export function printResult(result: SDKResultMessage): unknown {
  console.log("\n=== 结果 ===");
  console.log("  subtype：", result.subtype);
  if (result.subtype === "success") {
    console.log("  回合数：", result.num_turns, "　耗时：", result.duration_ms, "ms（其中 API", result.duration_api_ms, "ms）");
    console.log("  花费：$", result.total_cost_usd.toFixed(4));
    const u = result.usage;
    console.log(
      `  token：输入 ${u.input_tokens} / 输出 ${u.output_tokens} / 缓存读 ${u.cache_read_input_tokens} / 缓存写 ${u.cache_creation_input_tokens}`,
    );
  } else {
    console.log("  is_error：", result.is_error);
    for (const e of result.errors) console.log("  错误：", e);
  }
  if (result.permission_denials.length) {
    console.log("  被拒绝的工具调用：", result.permission_denials.map((d) => d.tool_name).join("、"));
  }
  return result.subtype === "success" ? result.structured_output : undefined;
}

// 一条 assistant 消息的 message.content 里可能是文本块，也可能是 tool_use 块
export function printAssistant(content: SDKAssistantMessage["message"]["content"]) {
  for (const block of content) {
    if (block.type === "text") console.log(`[assistant] ${block.text}`);
    else if (block.type === "tool_use") console.log(`[assistant→调用工具] ${block.name} ${shorten(block.input)}`);
  }
}

// 工具执行结果以 user 消息（tool_result 块）回流给模型，这是 agent loop 的「下半场」
export function printToolResults(content: SDKUserMessage["message"]["content"]) {
  if (typeof content === "string") return;
  for (const block of content) {
    if (block.type !== "tool_result") continue;
    console.log(`[tool_result${block.is_error ? "（出错）" : ""}] ${shorten(block.content, 160)}`);
  }
}
