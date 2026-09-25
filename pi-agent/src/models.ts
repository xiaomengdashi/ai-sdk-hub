/**
 * 列出 ModelRuntime 眼里的模型：
 * - models.json 注册的第三方模型（getAllModels 只看注册表）
 * - 真正"可用"的模型（getAllAvailable 会校验凭证能否解析，apiKey 的 ${ENV} 插值失败就不算）
 */
import { createModelRuntime, modelId, providerId } from "./config.ts";

const modelRuntime = await createModelRuntime();

const registered = modelRuntime.getModels(providerId);
console.log(`models.json 注册的 ${providerId} 模型：`);
for (const model of registered) {
	console.log(`  ${model.provider}/${model.id}`);
}

const available = await modelRuntime.getAvailable();
console.log(`\n凭证可用、可直连的模型（共 ${available.length} 个）：`);
for (const model of available) {
	console.log(`  ${model.provider}/${model.id}`);
}

if (!available.some((m) => m.provider === providerId && m.id === modelId)) {
	console.error(
		`\n${providerId}/${modelId} 不在"可用"列表里：检查 THIRD_PARTY_API_KEY 是否已加载、端点是否可达。`,
	);
}
