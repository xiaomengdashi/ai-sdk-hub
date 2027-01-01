import { SpaceXSI } from "@xai-official/sdk";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`缺少环境变量 ${name}（照着 .env.example 填 .env）`);
  return value;
}

// 在顶层做完非空收窄再导出：直接 export process.env.X 的话，导入方拿到的仍是 string | undefined
const baseURL = requireEnv("THIRD_PARTY_BASE_URL");
const apiKey = requireEnv("THIRD_PARTY_API_KEY");

// 不传 apiKey/baseURL 时 SDK 默认读 XAI_API_KEY、打 https://api.x.ai/v1。
// 这里显式传入，好让同一套示例既能走官方又能走 Responses API 兼容网关。
export const client = new SpaceXSI({ baseURL, apiKey });

export const model: string = requireEnv("THIRD_PARTY_MODEL");
