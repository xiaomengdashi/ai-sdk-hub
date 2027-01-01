import {
  FunctionCallingConfigMode,
  type Content,
  type FunctionCall,
  type FunctionDeclaration,
  type Part,
} from "@google/genai";
import { ai, model } from "./client.ts";

const functionDeclarations: FunctionDeclaration[] = [
  {
    name: "add",
    description: "把两个数字相加，返回结果",
    parametersJsonSchema: {
      type: "object",
      properties: { a: { type: "number" }, b: { type: "number" } },
      required: ["a", "b"],
      additionalProperties: false,
    },
  },
  {
    name: "multiply",
    description: "把两个数字相乘，返回结果",
    parametersJsonSchema: {
      type: "object",
      properties: { a: { type: "number" }, b: { type: "number" } },
      required: ["a", "b"],
      additionalProperties: false,
    },
  },
];

function num(args: unknown): { a: number; b: number } {
  if (typeof args !== "object" || args === null) {
    throw new Error("需要数字参数 a 和 b");
  }
  const record = args as Record<string, unknown>;
  const extraKey = Object.keys(record).find((key) => key !== "a" && key !== "b");
  if (extraKey !== undefined) throw new Error(`包含未声明的参数：${extraKey}`);

  const { a, b } = record;
  if (typeof a !== "number" || typeof b !== "number") {
    throw new Error("需要数字参数 a 和 b");
  }
  if (!Number.isFinite(a) || !Number.isFinite(b)) {
    throw new Error("参数必须是有限数字");
  }
  return { a, b };
}

const handlers = new Map<string, (args: unknown) => number>([
  [
    "add",
    (args) => {
      const { a, b } = num(args);
      return a + b;
    },
  ],
  [
    "multiply",
    (args) => {
      const { a, b } = num(args);
      return a * b;
    },
  ],
]);

function runTool(call: FunctionCall): Part {
  let response: Record<string, unknown>;
  try {
    const handler = call.name ? handlers.get(call.name) : undefined;
    if (!handler) throw new Error(`未知工具：${call.name ?? "(缺少名称)"}`);
    const result = handler(call.args);
    if (!Number.isFinite(result)) throw new Error("计算结果不是有限数字");
    response = { result };
  } catch (error) {
    response = { error: error instanceof Error ? error.message : String(error) };
  }
  return {
    functionResponse: {
      id: call.id,
      name: call.name ?? "unknown",
      response,
    },
  };
}

const contents: Content[] = [
  { role: "user", parts: [{ text: "3 加 7 等于多少？再把结果乘以 2 呢？" }] },
];

let answered = false;
for (let turn = 0; turn < 6; turn++) {
  const response = await ai.models.generateContent({
    model,
    contents,
    config: {
      tools: [{ functionDeclarations }],
      toolConfig: {
        functionCallingConfig: { mode: FunctionCallingConfigMode.AUTO },
      },
    },
  });

  const calls = response.functionCalls ?? [];
  if (calls.length === 0) {
    const finalText = response.text?.trim();
    if (!finalText) throw new Error("模型没有返回最终文本");
    console.log("=== 最终回答 ===");
    console.log(finalText);
    answered = true;
    break;
  }

  const modelContent = response.candidates?.[0]?.content;
  if (modelContent) contents.push(modelContent);

  const responseParts: Part[] = [];
  for (const call of calls) {
    console.log(`[turn ${turn}] 调用 ${call.name}`, JSON.stringify(call.args));
    const part = runTool(call);
    console.log(`[turn ${turn}] 返回`, JSON.stringify(part.functionResponse?.response));
    responseParts.push(part);
  }
  contents.push({ role: "user", parts: responseParts });
}

if (!answered) throw new Error("工具循环超过 6 轮，已停止");
