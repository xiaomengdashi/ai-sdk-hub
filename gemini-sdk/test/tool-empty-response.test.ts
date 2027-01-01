import assert from "node:assert/strict";
import test from "node:test";
import { runExample, sendJson, withTestServer } from "./helpers.ts";

test("tools 示例在模型没有最终文本时明确失败", async () => {
  await withTestServer(
    (_request, response) => {
      sendJson(response, {
        candidates: [
          {
            index: 0,
            content: { role: "model", parts: [] },
            finishReason: "SAFETY",
          },
        ],
        promptFeedback: { blockReason: "SAFETY" },
        modelVersion: "gemini-test",
      });
    },
    async ({ baseUrl }) => {
      await assert.rejects(runExample("tools", baseUrl), /没有返回最终文本/);
    },
  );
});
