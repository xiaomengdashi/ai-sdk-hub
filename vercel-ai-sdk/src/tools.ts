import { tool } from "ai";
import { z } from "zod";

// 故意做成纯本地查表 + Intl，不联网、不要额外的 API Key，好让 tool loop 能直接跑通
const CITY_TIMEZONES: Record<string, string> = {
  北京: "Asia/Shanghai",
  上海: "Asia/Shanghai",
  深圳: "Asia/Shanghai",
  纽约: "America/New_York",
  旧金山: "America/Los_Angeles",
  伦敦: "Europe/London",
  巴黎: "Europe/Paris",
  东京: "Asia/Tokyo",
  悉尼: "Australia/Sydney",
};

export const tools = {
  lookupTimezone: tool({
    description: "查一个城市所在的 IANA 时区名，例如 Asia/Shanghai",
    inputSchema: z.object({
      city: z.string().describe("城市名，中文或英文都行"),
    }),
    execute: async ({ city }) => {
      const hit = Object.entries(CITY_TIMEZONES).find(
        ([name]) => city.includes(name) || name.includes(city),
      );
      return hit
        ? { city: hit[0], timezone: hit[1] }
        : { city, timezone: null, error: `不认识的城市：${city}` };
    },
  }),

  currentTime: tool({
    description: "查某个 IANA 时区的当前日期和时间",
    inputSchema: z.object({
      timezone: z.string().describe("IANA 时区名，例如 Asia/Shanghai"),
    }),
    execute: async ({ timezone }) => {
      const now = new Date();
      try {
        const localTime = new Intl.DateTimeFormat("zh-CN", {
          timeZone: timezone,
          dateStyle: "full",
          timeStyle: "long",
        }).format(now);
        return { timezone, localTime, utc: now.toISOString() };
      } catch {
        // timezone 由模型现编，非法值会让 Intl 直接抛 RangeError
        return { timezone, localTime: null, error: `非法时区名：${timezone}` };
      }
    },
  }),
};

export const instructions = `你是一个时间助手。要回答某个城市的当前时间，必须先用 lookupTimezone 查出它的 IANA 时区，再用 currentTime 查该时区的时间，不要凭记忆猜时间。用中文简洁作答。`;
