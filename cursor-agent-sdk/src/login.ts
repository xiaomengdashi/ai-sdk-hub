import { Cursor, getDefaultSdkAuthPath } from "@cursor/sdk";

// 没有 API Key 时的替代路径：浏览器登录 -> 铸造一个 90 天有效的 user API Key
// -> 落盘到 ~/.cursor/sdk/auth.json。之后所有示例都会自动回落用这份凭证。
const result = await Cursor.auth.login({ apiKeyName: "ai-sdk-hub" });

console.log("登录成功");
console.log("  账号：", result.email ?? "(未返回邮箱)");
console.log("  凭证：", getDefaultSdkAuthPath());
console.log("  过期：", new Date(result.apiKeyExpiresAtMs).toISOString());
console.log("\n现在可以直接跑 npm run models / quickstart，不用往 .env 里抄 Key。");
