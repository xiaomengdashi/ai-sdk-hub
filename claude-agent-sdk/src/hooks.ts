import { query } from "@anthropic-ai/claude-agent-sdk";
import type { HookCallback } from "@anthropic-ai/claude-agent-sdk";
import { baseOptions } from "./config.ts";
import { printAssistant, printInit, printResult, printToolResults, shorten } from "./format.ts";

// hooks 是进程内回调，在 SDK 侧响应 CLI 的生命周期事件。不想拦、只想观察时返回 {} 即可。
// 回调入参是所有事件 input 的联合类型，先用 hook_event_name 收窄再取字段。
const onStart: HookCallback = async (input) => {
  if (input.hook_event_name !== "SessionStart") return {};
  // SessionStart：会话建立时注入一段额外上下文，相当于给这轮会话塞 system 级信息
  return {
    hookSpecificOutput: {
      hookEventName: "SessionStart",
      additionalContext: "当前是 hooks 示例会话，回答请控制在两句话以内。",
    },
  };
};

const onPromptSubmit: HookCallback = async (input) => {
  if (input.hook_event_name !== "UserPromptSubmit") return {};
  console.log("[UserPromptSubmit]", shorten(input.prompt, 60));
  return {};
};

const onPreToolUse: HookCallback = async (input) => {
  if (input.hook_event_name !== "PreToolUse") return {};
  const path = String((input.tool_input as { file_path?: string } | undefined)?.file_path ?? "");
  console.log(`[PreToolUse] ${input.tool_name} ${path}`);
  // PreToolUse 能当权限闸门用：permissionDecision 'deny' 直接拦下这次调用，原因回给模型
  if (input.tool_name === "Read" && path.endsWith("README.md")) {
    return {
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: "示例 hook：README.md 不许读，改看 package.json。",
      },
    };
  }
  return {};
};

const onPostToolUse: HookCallback = async (input) => {
  if (input.hook_event_name !== "PostToolUse") return {};
  const failed = (input.tool_response as { isError?: boolean } | undefined)?.isError === true;
  console.log(`[PostToolUse] ${input.tool_name} ${failed ? "出错" : "完成"} ${input.duration_ms ?? "?"}ms`);
  return {};
};

const onStop: HookCallback = async (input) => {
  if (input.hook_event_name !== "Stop") return {};
  console.log("[Stop] 最后一条回复：", shorten(input.last_assistant_message ?? "", 60));
  return {};
};

const q = query({
  prompt: "读一下 README.md，用一句话总结这个项目。",
  options: baseOptions({
    hooks: {
      SessionStart: [{ hooks: [onStart] }],
      UserPromptSubmit: [{ hooks: [onPromptSubmit] }],
      PreToolUse: [{ hooks: [onPreToolUse] }],
      PostToolUse: [{ hooks: [onPostToolUse] }],
      Stop: [{ hooks: [onStop] }],
    },
  }),
});

for await (const message of q) {
  if (message.type === "system" && message.subtype === "init") printInit(message);
  else if (message.type === "assistant") printAssistant(message.message.content);
  else if (message.type === "user") printToolResults(message.message.content);
  else if (message.type === "result") printResult(message);
}
