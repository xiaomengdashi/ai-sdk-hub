import { ai, baseUrl, model } from "./client.ts";

console.log("当前端点:", baseUrl);
console.log("当前模型:", model);

const models = await ai.models.list();
let count = 0;

console.log("\n=== Gemini 模型清单 ===");
for await (const item of models) {
  console.log(" -", item.name, item.displayName ? `(${item.displayName})` : "");
  count++;
}
console.log(`\n共 ${count} 个模型`);
