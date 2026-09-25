/**
 * 自定义工具：defineTool() + customTools 直传（不用写 extension 文件）。
 *
 * 两个工具故意串成两步（先查时区、再查时间），一次运行就能看见完整的 tool loop。
 * noTools: "builtin" 关掉内置 read/bash/edit/write，只留这两个自定义工具。
 */
import { defineTool, SessionManager } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";
import { createPiSession, logSessionEvents } from "./config.ts";

const TIMEZONES: Record<string, string> = {
	北京: "Asia/Shanghai",
	上海: "Asia/Shanghai",
	东京: "Asia/Tokyo",
	纽约: "America/New_York",
	伦敦: "Europe/London",
	巴黎: "Europe/Paris",
};

const lookupTimezone = defineTool({
	name: "lookupTimezone",
	label: "查时区",
	description: "查城市所在的 IANA 时区。支持：北京、上海、东京、纽约、伦敦、巴黎",
	parameters: Type.Object({
		city: Type.String({ description: "城市名，如：北京" }),
	}),
	execute: async (_toolCallId, { city }) => ({
		content: [{ type: "text", text: JSON.stringify({ city, timezone: TIMEZONES[city] ?? null }) }],
		details: {},
	}),
});

const currentTime = defineTool({
	name: "currentTime",
	label: "查当前时间",
	description: "按 IANA 时区返回当前本地时间（ISO 8601 与易读格式）",
	parameters: Type.Object({
		timezone: Type.String({ description: "IANA 时区，如：Asia/Shanghai" }),
	}),
	execute: async (_toolCallId, { timezone }) => {
		const now = new Date();
		const formatted = new Intl.DateTimeFormat("zh-CN", {
			timeZone: timezone,
			dateStyle: "full",
			timeStyle: "medium",
		}).format(now);
		return {
			content: [{ type: "text", text: JSON.stringify({ timezone, iso: now.toISOString(), formatted }) }],
			details: {},
		};
	},
});

const { session } = await createPiSession({
	noTools: "builtin",
	customTools: [lookupTimezone, currentTime],
	sessionManager: SessionManager.inMemory(),
});

const unsubscribe = logSessionEvents(session);

try {
	await session.prompt("现在北京几点？先查时区再查时间，最后用中文回答。");
} finally {
	unsubscribe();
	session.dispose();
}

console.log("\n\n===== 最终回答 =====");
console.log(session.getLastAssistantText());
