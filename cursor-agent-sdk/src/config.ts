import { Cursor } from "@cursor/sdk";
import type { ModelSelection, ToolName } from "@cursor/sdk";

export const model: ModelSelection = { id: process.env.CURSOR_MODEL || "auto" };

export const cwd = process.env.CURSOR_AGENT_CWD || process.cwd();

// local agent 默认工具集里带 shell / edit / write / delete，会真的在 cwd 里改文件。
// 学习示例统一收窄成只读；想让它动手就往这个数组里加 "edit"、"shell" 等。
export const readOnlyTools: ToolName[] = ["read", "grep", "glob", "ls"];

// 返回 undefined 表示「不显式传 apiKey，让 SDK 自己回落到 ~/.cursor/sdk/auth.json」
export async function resolveApiKey(): Promise<string | undefined> {
  const fromEnv = process.env.CURSOR_API_KEY;
  if (fromEnv) return fromEnv;

  const auth = await Cursor.auth.status();
  if (auth.status === "logged-in") return undefined;

  throw new Error(
    "缺少凭证：在 .env 里填 CURSOR_API_KEY，或者先跑 `npm run login` 走浏览器登录（Key 会存到 ~/.cursor/sdk/auth.json，之后自动生效）。",
  );
}
