import { query } from "@anthropic-ai/claude-agent-sdk";
import { baseOptions } from "./config.ts";
import { printAssistant, printInit, printResult, printToolResults, shorten } from "./format.ts";

// permissionMode 'default' 下，没预批的工具（Bash / Write / Edit）每次调用都会先回调 canUseTool。
// 返回值只有 allow / deny 两种，没有 ask —— 无头模式下没人可问，deny 必须带 message，模型会看到原因。
// 注意 Claude Code 自己先把一批只读命令（ls / cat / pwd / whoami …）直接放行，根本不回调；
// 所以要看到审批，得用真有副作用的命令。下面三条命令刚好覆盖三种路径：
//   ls     → CLI 内部判定只读，直接执行，不经过 canUseTool
//   mkdir  → 回调 canUseTool，命中白名单，allow
//   touch  → 回调 canUseTool，不在白名单，deny（模型会在回答里说明被拒的原因）
const SAFE_BASH = /^(ls|cat|wc|head|pwd|mkdir)\b/;

const q = query({
  prompt:
    "依次做三件事，每件做完再做下一件：1) 看看当前目录有哪些文件；" +
    "2) 运行 `mkdir -p /tmp/claude-agent-sdk-demo` 建一个临时目录；" +
    "3) 运行 `touch /tmp/claude-agent-sdk-demo/notes.txt` 在里面建个文件。最后汇总每一步的结果。",
  options: baseOptions({
    tools: ["Read", "Bash"],
    permissionMode: "default",
    canUseTool: async (toolName, input) => {
      const detail = toolName === "Bash" ? String(input.command) : shorten(input, 80);
      console.log(`  [权限询问] ${toolName} ${detail}`);

      if (toolName === "Read") return { behavior: "allow" };
      if (toolName === "Bash" && SAFE_BASH.test(String(input.command))) return { behavior: "allow" };
      return { behavior: "deny", message: "示例只放行白名单里的命令（ls / cat / wc / head / pwd / mkdir），其余一律拒绝" };
    },
  }),
});

for await (const message of q) {
  if (message.type === "system" && message.subtype === "init") printInit(message);
  else if (message.type === "assistant") printAssistant(message.message.content);
  else if (message.type === "user") printToolResults(message.message.content);
  else if (message.type === "result") printResult(message);
}
