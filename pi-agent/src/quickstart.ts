/**
 * quickstart：createAgentSession() 最小可用示例。
 *
 * pi 是 coding agent harness（内置 ls/find/read/bash/edit/write 工具），
 * 所以 quickstart 不发纯聊天，而是在沙箱目录里让它真的调 ls + read。
 */
import { SessionManager } from "@earendil-works/pi-coding-agent";
import { createPiSession, ensureSandbox, logSessionEvents } from "./config.ts";

const sandboxDir = ensureSandbox();

const { session } = await createPiSession({
	cwd: sandboxDir,
	sessionManager: SessionManager.inMemory(sandboxDir),
});

const unsubscribe = logSessionEvents(session);

try {
	await session.prompt("当前目录（含子目录）有哪些文件？读一下每个文本文件的内容，最后用一句话总结这些文件在讲什么。");
} finally {
	unsubscribe();
	session.dispose();
}

console.log("\n\n===== 最终回答 =====");
console.log(session.getLastAssistantText());

console.log("\n===== 会话轨迹 =====");
for (const message of session.state.messages) {
	if (message.role === "assistant") {
		const summary = message.content
			.map((block) =>
				block.type === "text"
					? `text(${block.text.length} 字)`
					: block.type === "toolCall"
						? `toolCall(${block.name})`
						: block.type,
			)
			.join(" + ");
		console.log(`${"assistant".padEnd(11)} ${summary}`);
	} else if (message.role === "toolResult") {
		console.log(`${"toolResult".padEnd(11)} 结果 ${message.content.length} 块`);
	} else if (message.role === "user" && typeof message.content === "string") {
		console.log(`${"user".padEnd(11)} ${message.content.slice(0, 50)}`);
	} else {
		console.log(`${message.role.padEnd(11)}`);
	}
}
