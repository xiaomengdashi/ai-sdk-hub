import { Agent } from "@cursor/sdk";
import type { SDKCustomTool, ToolName } from "@cursor/sdk";
import { cwd, model, resolveApiKey } from "./config.ts";

// customTools 是「进程内回调工具」，SDK 把它挂成内置的 custom-user-tools MCP server。
// 只有 local agent 支持，cloud agent 会忽略这个字段。
// 回调跑在宿主进程里，所以永远不需要交互式批准，沙箱 / autoReview 模式下照样能执行。
const customTools: Record<string, SDKCustomTool> = {
  get_weather: {
    description: "查某个城市当前的天气（示例假数据，不联网）",
    // 注意是 JSON Schema 的普通对象，不是 zod
    inputSchema: {
      type: "object",
      properties: {
        city: { type: "string", description: "城市名，例如 上海" },
      },
      required: ["city"],
    },
    execute: async (args) => {
      const city = String(args.city ?? "未知");
      const fake: Record<string, { condition: string; temperatureC: number }> = {
        上海: { condition: "晴", temperatureC: 26 },
        北京: { condition: "小雨", temperatureC: 19 },
      };
      return { city, ...(fake[city] ?? { condition: "多云", temperatureC: 22 }) };
    },
  },
};

// "mcp" 是能力组：customTools 走 MCP 通道，tools 里不放 "mcp" 等于把 MCP 整体关掉。
// 其余仍是只读工具，避免 agent 真去改 cwd 里的文件。
const tools: ToolName[] = ["read", "grep", "glob", "ls", "mcp"];

const agent = await Agent.create({
  name: "custom-tools-demo",
  apiKey: await resolveApiKey(),
  model,
  tools,
  local: { cwd, customTools },
});

try {
  console.log("=== 第一轮：让它调自定义工具 ===");
  const first = await agent.send("用 get_weather 分别查上海和北京的天气，然后对比一下哪个更暖和。");
  for await (const event of first.stream()) {
    if (event.type === "tool_call") {
      console.log(`  [tool_call] ${event.name} → ${event.status}`, JSON.stringify(event.args ?? {}).slice(0, 80));
    }
  }
  console.log("  回答：", first.result ?? "(无文本结果)");

  // 第二轮：同一个 agent 上追问。会话历史由 SDK 自动持久化（默认走 node:sqlite 落盘，
  // 缺 node:sqlite 会直接报错而非降级），不用自己拼 messages。
  console.log("\n=== 第二轮：同会话追问 ===");
  const second = await agent.send("那这两个城市里更适合晾衣服的是哪个？一句话回答。");
  const secondResult = await second.wait(); // 不关心中间事件时，直接 wait() 拿终态
  console.log("  status：", secondResult.status);
  console.log("  回答：", secondResult.result ?? "(无文本结果)");
  if (secondResult.usage) console.log("  本轮 token：", secondResult.usage.totalTokens);

  // 进程重启后可以用 Agent.resume(agentId, { ... }) 接着这段会话聊
  console.log("\nagentId（下次用 Agent.resume 接着聊）：", agent.agentId);

  // getUsage 是账号级功能：套餐没开通时会 403 feature_unavailable，不代表运行失败
  try {
    const usage = await agent.getUsage();
    console.log("累计用量：", usage.usage.totalTokens, "token；成本（分）：", usage.cost?.chargedCents ?? "未上报");
  } catch (e) {
    console.log(`累计用量：当前账号未开通 usage 接口（${(e as { code?: string }).code ?? e}），跳过`);
  }
} finally {
  agent.close();
}
