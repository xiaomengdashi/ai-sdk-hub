import { client, model } from "./client.ts";

console.log("当前端点:", client.baseURL);
console.log("当前模型:", model);

// account.apiKey() 打 GET /api-key，回显这把 Key 的名字/状态/权限。
// 注意：很多兼容网关不实现这个只读端点，会 404——兜底跳过，不影响对话。
console.log("\n=== API Key 信息（GET /api-key）===");
try {
  const info = await client.account.apiKey();
  console.log("name:", info.name);
  console.log("disabled:", info.api_key_disabled);
  console.log("acls:", info.acls);
} catch (err) {
  console.log("(端点未实现或无权限，跳过)", err instanceof Error ? err.message : err);
}

// models.list() 打 GET /models。官方回 xAI 模型清单；网关可能回 OpenAI 形状或干脆没有。
console.log("\n=== 模型清单（GET /models）===");
try {
  const list = await client.models.list();
  const ids = list.data.map((m) => m.id);
  console.log(`共 ${ids.length} 个：`);
  for (const id of ids) console.log(" -", id);
} catch (err) {
  console.log("SDK models.list() 失败，退回裸 fetch：", err instanceof Error ? err.message : err);
  const res = await fetch(`${client.baseURL}/models`, {
    headers: { Authorization: `Bearer ${process.env.THIRD_PARTY_API_KEY}` },
  });
  const body = (await res.json()) as { data?: Array<{ id: string }> };
  for (const m of body.data ?? []) console.log(" -", m.id);
}
