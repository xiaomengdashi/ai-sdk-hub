import { Agent, run, tool } from "@openai/agents";
import { z } from "zod";

// 定义一个计算器工具：只做本地加法，不需要调用模型或网络，跑起来最稳
const addTool = tool({
  name: "add",
  description: "把两个数字相加，返回结果",
  parameters: z.object({
    a: z.number().describe("第一个数字"),
    b: z.number().describe("第二个数字"),
  }),
  execute: async ({ a, b }) => ({
    result: a + b,
  }),
});

const agent = new Agent({
  name: "Math assistant",
  instructions: "你是一位数学助手。用户问加法时，请优先调用 add 工具；用其他方式算要说明原因。",
  tools: [addTool],
});

const result = await run(agent, "3 加 7 等于多少？");
console.log(result.finalOutput);
console.log("最后处理请求的 Agent:", result.lastAgent?.name);
