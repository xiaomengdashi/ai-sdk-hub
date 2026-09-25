import {
  Agent,
  OpenAIChatCompletionsModel,
  run,
  setDefaultOpenAIClient,
  setDefaultOpenAIKey,
  setOpenAIAPI,
  setTracingDisabled,
} from "@openai/agents";
import OpenAI from "openai";

const baseURL = process.env.THIRD_PARTY_BASE_URL;
const apiKey = process.env.THIRD_PARTY_API_KEY;
const modelName = process.env.THIRD_PARTY_MODEL;

if (!baseURL || !apiKey || !modelName) {
  throw new Error(
    "需要三个环境变量：THIRD_PARTY_BASE_URL、THIRD_PARTY_API_KEY、THIRD_PARTY_MODEL",
  );
}

const PROMPT = "When did the Roman Empire fall?";
const INSTRUCTIONS = "You answer history questions clearly and concisely.";

// 方式一：改全局默认。此后进程内所有用字符串 model 名的 Agent 都走这家第三方
export async function withGlobalDefaults() {
  // 第三方基本只兼容 Chat Completions，不支持 OpenAI 的 Responses API，必须切
  setOpenAIAPI("chat_completions");
  setDefaultOpenAIKey(apiKey);
  setDefaultOpenAIClient(new OpenAI({ baseURL, apiKey }));
  // trace 默认回传 OpenAI 平台，用第三方 key 会失败
  setTracingDisabled(true);

  const agent = new Agent({ name: "History tutor", instructions: INSTRUCTIONS, model: modelName });
  const result = await run(agent, PROMPT);
  console.log(result.finalOutput);
}

// 方式二：只给单个 Agent 换模型，其余 Agent 仍走 OpenAI 官方。适合混用多家供应商
export async function withPerAgentModel() {
  setTracingDisabled(true);

  const agent = new Agent({
    name: "History tutor",
    instructions: INSTRUCTIONS,
    model: new OpenAIChatCompletionsModel(new OpenAI({ baseURL, apiKey }), modelName),
  });
  const result = await run(agent, PROMPT);
  console.log(result.finalOutput);
}

if (import.meta.main) {
  await withGlobalDefaults();
}
