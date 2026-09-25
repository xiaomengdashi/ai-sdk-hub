import { ChatOpenAI } from "@langchain/openai";
import { AIMessage, type BaseMessage } from "@langchain/core/messages";

const { THIRD_PARTY_BASE_URL: baseURL, THIRD_PARTY_API_KEY: apiKey, THIRD_PARTY_MODEL: model } =
  process.env;

if (!baseURL || !apiKey || !model) {
  throw new Error(
    "缺少配置：请在 .env 里填 THIRD_PARTY_BASE_URL、THIRD_PARTY_API_KEY、THIRD_PARTY_MODEL",
  );
}

/**
 * createDeepAgent 不传 model 时默认 claude-sonnet-4-5-20250929（要 ANTHROPIC_API_KEY），
 * 这里换成任意 OpenAI 兼容端点。deep agent 一轮任务会跑几十次工具调用，
 * 所以端点必须支持 function calling，否则 agent 会退化成只会聊天。
 */
export function createModel() {
  return new ChatOpenAI({
    model,
    apiKey,
    temperature: 0,
    configuration: { baseURL },
  });
}

/** 最终回答：AIMessage.content 可能是 string，也可能是分块数组 */
export function finalText(messages: BaseMessage[]): string {
  const last = messages.at(-1);
  const content = last?.content ?? "";
  if (typeof content === "string") return content;
  return content
    .map((block) =>
      block && typeof block === "object" && "text" in block ? String(block.text) : "",
    )
    .join("");
}

/** 这轮跑过的工具序列，用来观察 harness 到底自己调了什么 */
export function toolTrace(messages: BaseMessage[]): string[] {
  return messages.flatMap((message) =>
    message instanceof AIMessage ? (message.tool_calls ?? []).map((call) => call.name) : [],
  );
}
