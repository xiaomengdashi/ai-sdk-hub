import { getSessionMessages, listSessions, query, renameSession } from "@anthropic-ai/claude-agent-sdk";
import type { SDKAssistantMessage } from "@anthropic-ai/claude-agent-sdk";
import { cwd, baseOptions } from "./config.ts";
import { printAssistant, printInit, printResult } from "./format.ts";

// 会话持久化是 CLI 做的：每个 cwd 一份，存在 ~/.claude/projects/<cwd 把 / 换成 ->/ 下的 JSONL。
// listSessions({ dir }) 只读本地文件，不拉起子进程，也就不花 token
const sessions = await listSessions({ dir: cwd, limit: 5 });
console.log(`=== ${cwd} 下最近 ${sessions.length} 个会话 ===`);
for (const s of sessions) {
  const time = new Date(s.lastModified).toLocaleString("zh-CN", { hour12: false });
  console.log(`\n${s.sessionId}`);
  console.log(`  标题：${(s.customTitle ?? s.summary) || "(无)"}`);
  console.log(`  首条提问：${s.firstPrompt?.replace(/\s+/g, " ").slice(0, 80) ?? "(无)"}`);
  console.log(`  最后修改：${time}${s.gitBranch ? `　分支：${s.gitBranch}` : ""}`);
}

if (sessions[0] === undefined) {
  console.log("\n还没有会话：先跑 `npm run quickstart` 或 `npm run custom-tools` 再回来。");
} else {
  const latest = sessions[0];

  console.log("\n=== 回放最新会话的前几条消息（getSessionMessages）===");
  const messages = await getSessionMessages(latest.sessionId, { dir: cwd, limit: 4 });
  // SessionMessage.message 是 unknown，要自己按 Messages API 的形状收窄
  for (const m of messages) {
    if (m.type === "assistant") printAssistant((m.message as SDKAssistantMessage["message"]).content);
    else if (m.type === "user") {
      const content = (m.message as { content: unknown }).content;
      if (typeof content === "string") console.log(`[user] ${content.slice(0, 80)}`);
    }
  }

  console.log("\n=== resume 接着聊 ===");
  const q = query({
    prompt: "用一句话重复你上一条回答的要点。",
    options: baseOptions({ resume: latest.sessionId }),
  });
  for await (const message of q) {
    if (message.type === "system" && message.subtype === "init") printInit(message);
    else if (message.type === "assistant") printAssistant(message.message.content);
    else if (message.type === "result") printResult(message);
  }

  // 改名也是本地操作：rename / tag / archive / delete / fork 一族都直接改 JSONL 和索引
  await renameSession(latest.sessionId, `sessions-demo ${new Date().toISOString().slice(11, 19)}`, { dir: cwd });
  console.log("已重命名为：", (await listSessions({ dir: cwd, limit: 1 }))[0]?.customTitle);
}
