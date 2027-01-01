import { GoogleGenAI } from "@google/genai";

const baseUrl = process.env.THIRD_PARTY_BASE_URL?.replace(/\/+$/, "");
const apiKey = process.env.THIRD_PARTY_API_KEY;
const configuredModel = process.env.THIRD_PARTY_MODEL;

if (!baseUrl || !apiKey || !configuredModel) {
  throw new Error(
    "需要三个环境变量：THIRD_PARTY_BASE_URL、THIRD_PARTY_API_KEY、THIRD_PARTY_MODEL（照着 .env.example 填 .env）",
  );
}

export const ai = new GoogleGenAI({
  apiKey,
  httpOptions: { baseUrl },
});

export const model: string = configuredModel;
export { baseUrl };
