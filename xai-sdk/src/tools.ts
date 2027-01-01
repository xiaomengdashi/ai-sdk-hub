import {
  type FunctionToolCall,
  type InputItem,
  type Tool,
  isFunctionCall,
} from "@xai-official/sdk";
import { client, model } from "./client.ts";

// 纯本地计算器，不联网、不要额外 Key，好让 tool loop 直接跑通。
// 与 openai-agents-sdk 的 calculator 对照：那边用 zod 描述参数，这边用裸 JSON Schema。
const tools: Array<Tool> = [
  {
    type: "function",
    name: "add",
    description: "把两个数字相加，返回结果",
    parameters: {
      type: "object",
      properties: { a: { type: "number" }, b: { type: "number" } },
      required: ["a", "b"],
      additionalProperties: false,
    },
  },
  {
    type: "function",
    name: "multiply",
    description: "把两个数字相乘，返回结果",
    parameters: {
      type: "object",
      properties: { a: { type: "number" }, b: { type: "number" } },
      required: ["a", "b"],
      additionalProperties: false,
    },
  },
];

// 模型给的函数名/参数当作不可信输入：只派发白名单里的函数，先校验再执行。
function num(args: unknown): { a: number; b: number } {
  if (
    typeof args !== "object" ||
    args === null ||
    typeof (args as Record<string, unknown>).a !== "number" ||
    typeof (args as Record<string, unknown>).b !== "number"
  ) {
    throw new Error("需要数字参数 a 和 b");
  }
  const { a, b } = args as { a: number; b: number };
  return { a, b };
}

const handlers: Record<string, (args: unknown) => Promise<unknown>> = {
  add: async (args) => {
    const { a, b } = num(args);
    return { result: a + b };
  },
  multiply: async (args) => {
    const { a, b } = num(args);
    return { result: a * b };
  },
};

/** 回传给模型的 function_call_output 条目。SDK 没单独导出这个名字，按字段从 InputItem 里挑出来。 */
type FunctionCallOutputItem = Extract<InputItem, { call_id: string; output: unknown }>;

async function runTool(call: FunctionToolCall): Promise<FunctionCallOutputItem> {
  let output: unknown;
  try {
    // 用 hasOwn 挡掉原型链上的名字（toString / constructor…），否则 handlers[call.name] 会误命中内置方法
    const handler = Object.hasOwn(handlers, call.name) ? handlers[call.name] : undefined;
    if (!handler) throw new Error(`未知工具：${call.name}`);
    output = await handler(JSON.parse(call.arguments));
  } catch (err) {
    output = { error: err instanceof Error ? err.message : String(err) };
  }
  return {
    type: "function_call_output",
    call_id: call.call_id,
    output: JSON.stringify(output),
  };
}

const input: Array<InputItem> = [
  { role: "user", content: "3 加 7 等于多少？再把结果乘以 2 呢？" },
];

// 循环：流式收一轮 → 执行每个函数调用 → 把输出连同模型输出回传 → 直到某轮不再调用工具。
// 封顶 6 轮，防模型无限调工具。parallel_tool_calls:false 让每轮只调一个，便于观察轨迹。
for (let turn = 0; turn < 6; turn++) {
  const response = await client.responses.create({
    model,
    input,
    tools,
    parallel_tool_calls: false,
  });

  const calls = response.output.filter(isFunctionCall);
  if (calls.length === 0) {
    console.log("=== 最终回答 ===");
    console.log(response.toText());
    break;
  }

  input.push(...response.toInput());
  for (const call of calls) {
    console.log(`[turn ${turn}] 调用 ${call.name}(${call.arguments})`);
    const out = await runTool(call);
    console.log(`[turn ${turn}] 返回 ${out.output}`);
    input.push(out);
  }
}
