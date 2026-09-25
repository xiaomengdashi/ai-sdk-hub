/**
 * 从 .env 读第三方 OpenAI 兼容端点配置，生成 pi 专属 agentDir（.pi-agent/models.json），
 * 并导出共用的 createPiSession() / createModelRuntime()。
 *
 * pi 接第三方端点的官方姿势是 agentDir 下的 models.json（项目级 .pi/ 目录不放 models.json）。
 * 这里把 agentDir 指到本文件夹内，避免污染全局 ~/.pi/agent；
 * models.json 里的 apiKey 写成 ${THIRD_PARTY_API_KEY} 插值，真实 Key 不落盘，由 pi 从 process.env 解析。
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import {
	createAgentSession,
	ModelRuntime,
	type AgentSession,
} from "@earendil-works/pi-coding-agent";

function requireEnv(name: string): string {
	const value = process.env[name];
	if (!value) {
		console.error(`缺少环境变量 ${name}。请复制 .env.example 为 .env 并填写，npm script 会自动加载。`);
		process.exit(1);
	}
	return value;
}

const baseUrl = requireEnv("THIRD_PARTY_BASE_URL");
const apiKey = requireEnv("THIRD_PARTY_API_KEY");
export const modelId = requireEnv("THIRD_PARTY_MODEL");

export const providerId = "third-party";
export const agentDir = join(import.meta.dirname, "../.pi-agent");
export const modelsPath = join(agentDir, "models.json");
// 不接全局 ~/.pi/agent/auth.json：凭证统一走 models.json 的 ${THIRD_PARTY_API_KEY} 插值
export const authPath = join(agentDir, "auth.json");

mkdirSync(agentDir, { recursive: true });
writeFileSync(
	modelsPath,
	`${JSON.stringify(
		{
			providers: {
				[providerId]: {
					baseUrl,
					api: "openai-completions",
					apiKey: "${THIRD_PARTY_API_KEY}",
					models: [{ id: modelId }],
				},
			},
		},
		null,
		2,
	)}\n`,
);

export async function createModelRuntime() {
	return ModelRuntime.create({ authPath, modelsPath });
}

type SessionOptions = NonNullable<Parameters<typeof createAgentSession>[0]>;

export async function createPiSession(options: SessionOptions = {}) {
	const modelRuntime = await createModelRuntime();
	const model = modelRuntime.getModel(providerId, modelId);
	if (!model) {
		throw new Error(`models.json 里没找到 ${providerId}/${modelId}，检查 THIRD_PARTY_MODEL 拼写`);
	}
	return createAgentSession({
		...options,
		agentDir,
		modelRuntime,
		model,
	});
}

/** 订阅 session 事件：流式打印文本增量，工具调用打一行摘要 */
export function logSessionEvents(session: AgentSession) {
	return session.subscribe((event) => {
		if (event.type === "message_update" && event.assistantMessageEvent.type === "text_delta") {
			process.stdout.write(event.assistantMessageEvent.delta);
		} else if (event.type === "tool_execution_start") {
			console.log(`\n[tool] ${event.toolName}(${JSON.stringify(event.args)})`);
		} else if (event.type === "tool_execution_end") {
			if (event.isError) {
				console.log(`[tool] ${event.toolName} 出错：${JSON.stringify(event.result)}`);
			}
		}
	});
}

/** quickstart 用的沙箱目录：每次运行前补齐初始文件，重跑可复现 */
export function ensureSandbox(): string {
	const sandboxDir = join(import.meta.dirname, "../sandbox");
	const files: Record<string, string> = {
		"todo.md": "# 待办\n\n- [ ] 读完 pi 的 docs/sdk.md\n- [ ] 跑通 customTools 示例\n",
		"hello.txt": "你好，这里是 pi-agent 的沙箱目录。\n",
		"notes/models.json": '{\n  "hint": "这个文件只是用来凑数的，让 ls 输出不止一层"\n}\n',
	};
	for (const [rel, content] of Object.entries(files)) {
		const path = join(sandboxDir, rel);
		mkdirSync(dirname(path), { recursive: true });
		writeFileSync(path, content);
	}
	return sandboxDir;
}
