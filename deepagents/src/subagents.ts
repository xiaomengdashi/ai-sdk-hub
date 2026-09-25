// 子 agent 委派：harness 自带一个 task 工具，主 agent 用它把活派给子 agent。
// 子 agent 默认 mode: "isolated" —— 只看到你派给它的那句任务，有自己独立的上下文窗口，
// 干完只把结论回传，中间那几十轮工具调用不会污染主 agent 的上下文。
import { createDeepAgent, type SubAgent } from "deepagents";
import { tool } from "langchain";
import { z } from "zod";
import { createModel, finalText, toolTrace } from "./util.ts";

const countWords = tool(
  ({ text }) => `字符数 ${text.length}，单词数 ${text.trim().split(/\s+/).length}`,
  {
    name: "count_words",
    description: "统计一段文本的字符数与单词数",
    schema: z.object({ text: z.string() }),
  },
);

// 子 agent 可以有自己专属的工具、自己的模型、自己的系统提示
const wordCounter: SubAgent = {
  name: "word-counter",
  // description 是给主 agent 看的「什么时候该派给你」，写不清主 agent 就不会用你
  description: "统计文本长度。需要知道字数、词数时派给我。",
  systemPrompt: "你只做文本统计，用 count_words 工具，把数字结果直接回给调用方。",
  tools: [countWords],
  model: createModel(),
};

const agent = createDeepAgent({
  model: createModel(),
  subagents: [wordCounter],
  systemPrompt: "你是一个写作助理，用中文回答。",
});

const passage =
  "Deep Agents 是一个 agent harness：它不让你从零拼 prompt 和工具，" +
  "而是直接给你一个能规划、能读写文件、能派子 agent 的可运行 agent，你再按需改造。";

const result = await agent.invoke({
  messages: [
    {
      role: "user",
      content: `先派 word-counter 统计这段话的长度，再据此判断它适不适合做 README 的开篇第一段：${passage}`,
    },
  ],
});

console.log("=== 最终回答 ===");
console.log(finalText(result.messages));

// 轨迹里出现 task，就说明主 agent 确实走了委派而不是自己硬答
console.log("\n=== 本轮工具调用（主 agent 视角）===");
console.log(toolTrace(result.messages).join(" → ") || "（没有调用工具）");

// 另外：不传 subagents 时 harness 也会自带一个 general-purpose 子 agent，
// 主 agent 可以把「一大坨开放性子任务」整个甩给它。
