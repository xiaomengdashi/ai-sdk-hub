// 内置虚拟文件系统：默认 backend 是 StateBackend，文件存在 LangGraph 的 state 里，
// 跑完不会在你磁盘上留下任何东西 —— 结果通过 result.files 取。
// 想让它读写真实磁盘，换成 new FilesystemBackend({ rootDir }) 即可（见文件末尾注释）。
import { createDeepAgent } from "deepagents";
import { createModel, finalText, toolTrace } from "./util.ts";

const agent = createDeepAgent({
  model: createModel(),
  systemPrompt: "你是一个研究助理，用中文回答。",
});

const result = await agent.invoke({
  messages: [
    {
      role: "user",
      content: [
        "研究一下 LangGraph 的 checkpointer 是干什么的：",
        "把要点写进 notes/langgraph.md，再用 ls 确认文件在，",
        "然后用 read_file 读回来核对一遍，最后给我三句话总结。",
      ].join(""),
    },
  ],
});

console.log("=== 最终回答 ===");
console.log(finalText(result.messages));

console.log("\n=== 本轮工具调用 ===");
console.log(toolTrace(result.messages).join(" → ") || "（没有调用工具）");

// files 的 value 是 { content: string[]（按行）, created_at, modified_at }
const files = result.files ?? {};
console.log("\n=== 虚拟文件系统 ===");
for (const [path, file] of Object.entries(files)) {
  const content = Array.isArray(file.content) ? file.content.join("\n") : String(file.content);
  console.log(`\n--- ${path}（${content.length} 字符）---\n${content}`);
}

// 换成真实磁盘：
//   import { createDeepAgent, FilesystemBackend } from "deepagents";
//   createDeepAgent({ model: createModel(), backend: new FilesystemBackend({ rootDir: "./.tmp" }) })
// 这时 write_file/edit_file/delete 会真的作用于 rootDir 下的文件，务必把 rootDir 圈在可丢弃的目录里。
// 想再给它 shell，得换成 LocalShellBackend —— execute 工具只在 shell/sandbox backend 上存在，
// 默认 StateBackend 下拿不到，所以默认配置既碰不到你的磁盘也跑不了命令。
