import { query } from "@anthropic-ai/claude-agent-sdk";
import type { SDKUserMessage } from "@anthropic-ai/claude-agent-sdk";
import { baseOptions } from "./config.ts";

// supportedModels() / accountInfo() 这类「控制请求」只在流式输入模式下可用：
// prompt 不传字符串，而传一个 AsyncIterable<SDKUserMessage>。
// 这里故意让它一个 prompt 都不吐，只拿子进程当查询机，不花 token。
async function* noPrompt(): AsyncIterable<SDKUserMessage> {
  await new Promise<never>(() => {});
}

const q = query({ prompt: noPrompt(), options: baseOptions() });

try {
  // initializationResult() 等子进程握手完成，返回这轮会话的静态能力（斜杠命令、output style、模型列表……）
  const init = await q.initializationResult();
  console.log("=== 初始化 ===");
  console.log("  output style：", init.output_style);
  console.log("  斜杠命令：", init.commands.length, "个　子 agent：", init.agents.length, "个");

  console.log("\n=== 当前账号 ===");
  const account = await q.accountInfo();
  console.log("  邮箱：", account.email ?? "(未返回)");
  console.log("  组织：", account.organization ?? "(未返回)");
  console.log("  订阅类型：", account.subscriptionType ?? "(未返回)");
  console.log("  提供方：", account.apiProvider ?? "firstParty");

  console.log(`\n=== 当前目录可用的子 agent（${(await q.supportedAgents()).length} 个）===`);
  for (const a of await q.supportedAgents()) console.log(`  ${a.name} — ${a.description}`);

  const models = await q.supportedModels();
  console.log(`\n=== 可用模型（${models.length} 个）===`);
  for (const m of models) {
    console.log(`\n${m.value} — ${m.displayName}`);
    if (m.description) console.log(`  ${m.description}`);
    if (m.supportsEffort) console.log("  effort 档位：", m.supportedEffortLevels?.join(" / ") ?? "(未列出)");
    console.log(
      `  自适应思考：${m.supportsAdaptiveThinking ? "是" : "否"}　fast mode：${m.supportsFastMode ? "是" : "否"}　auto 权限：${m.supportsAutoMode ? "是" : "否"}`,
    );
  }
  console.log("\n把想用的模型名填进 .env 的 CLAUDE_MODEL。");
} finally {
  // 不发 prompt，直接收掉子进程
  q.close();
}
