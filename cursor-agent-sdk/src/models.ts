import { Cursor } from "@cursor/sdk";
import { resolveApiKey } from "./config.ts";

const apiKey = await resolveApiKey();

const me = await Cursor.me({ apiKey });
console.log("=== 当前凭证 ===");
console.log("  Key 名称：", me.apiKeyName);
console.log("  邮箱：", me.userEmail ?? "(团队 / 服务账号 Key，不绑定具体用户)");
console.log("  创建时间：", me.createdAt);

const models = await Cursor.models.list({ apiKey });
console.log(`\n=== 可用模型（${models.length} 个）===`);
for (const m of models) {
  console.log(`\n${m.id} — ${m.displayName}`);
  if (m.description) console.log(`  ${m.description}`);
  if (m.aliases?.length) console.log(`  别名：${m.aliases.join("、")}`);
  for (const p of m.parameters ?? []) {
    console.log(`  参数 ${p.id}：${p.values.map((v) => v.value).join(" | ")}`);
  }
  for (const v of m.variants ?? []) {
    const params = v.params.map((p) => `${p.id}=${p.value}`).join(",");
    console.log(`  变体 ${v.displayName}${v.isDefault ? "（默认）" : ""} → { id: "${m.id}", params: [${params}] }`);
  }
}

console.log("\n把想用的 id 填进 .env 的 CURSOR_MODEL；带参数的模型改 src/config.ts 里的 model.params。");
