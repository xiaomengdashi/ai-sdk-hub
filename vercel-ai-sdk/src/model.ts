import { createOpenAICompatible } from "@ai-sdk/openai-compatible";

const baseURL = process.env.THIRD_PARTY_BASE_URL;
const apiKey = process.env.THIRD_PARTY_API_KEY;
const modelName = process.env.THIRD_PARTY_MODEL;

if (!baseURL || !apiKey || !modelName) {
  throw new Error(
    "需要三个环境变量：THIRD_PARTY_BASE_URL、THIRD_PARTY_API_KEY、THIRD_PARTY_MODEL（照着 .env.example 填 .env）",
  );
}

const provider = createOpenAICompatible({
  name: "third-party",
  baseURL,
  apiKey,
  // 默认不会带 stream_options.include_usage，流式结果里的 totalUsage 会全是 undefined
  includeUsage: true,
});

export const model = provider(modelName);
