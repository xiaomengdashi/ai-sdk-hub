import type { Options } from "@anthropic-ai/claude-agent-sdk";

// agent 的工作目录。SDK 默认用 process.cwd()，这里允许用环境变量指到别的项目
export const cwd = process.env.CLAUDE_AGENT_CWD || process.cwd();

// 留空（undefined）则用 Claude Code CLI 的默认模型：settings 里的 ANTHROPIC_MODEL，再回落到账号默认
export const model = process.env.CLAUDE_MODEL || undefined;

// 内置工具全集里有 Bash / Edit / Write，会真的在 cwd 里改文件、跑命令。
// tools 是「可用工具白名单」；学习示例默认只开只读三件套，想让它动手就往这里加 "Bash"、"Edit"。
export const readOnlyTools = ["Read", "Glob", "Grep"];

// 每个示例共用的基础配置，各示例再用对象展开追加自己的字段
export function baseOptions(extra: Partial<Options> = {}): Options {
  return {
    cwd,
    model,
    tools: readOnlyTools,
    // 只保留示例自己通过 mcpServers 传进来的 MCP；否则 ~/.claude.json 和插件里的全部 MCP server
    // 都会被带进会话（看 init 消息的 mcp_servers 就知道），又慢又给模型塞一堆无关工具。
    strictMcpConfig: true,
    // 不传 settingSources = 和 `claude -p` 一样加载 user / project / local 全部设置，
    // 本机 ~/.claude/settings.json 里配的端点和密钥才会生效。
    // 在不信任的目录里跑时改成 []（隔离模式，连 CLAUDE.md 都不读）。
    ...extra,
  };
}
