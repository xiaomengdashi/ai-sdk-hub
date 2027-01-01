import assert from "node:assert/strict";
import test from "node:test";
import { runExample, sendSse, withTestServer } from "./helpers.ts";

test("streaming 示例消费 SSE 增量并打印最终回答与用量", async () => {
  await withTestServer(
    (_request, response) => {
      sendSse(response, [
        {
          candidates: [
            {
              index: 0,
              content: { role: "model", parts: [{ text: "好奇心" }] },
            },
          ],
          usageMetadata: {
            promptTokenCount: 5,
            candidatesTokenCount: 2,
            totalTokenCount: 7,
          },
          modelVersion: "gemini-test",
        },
        {
          candidates: [
            {
              index: 0,
              content: { role: "model", parts: [{ text: "让机器人不断探索。" }] },
              finishReason: "STOP",
            },
          ],
          usageMetadata: {
            promptTokenCount: 5,
            candidatesTokenCount: 9,
            totalTokenCount: 14,
          },
          modelVersion: "gemini-test",
        },
      ]);
    },
    async ({ baseUrl, requests }) => {
      const { stdout } = await runExample("streaming", baseUrl);
      assert.match(stdout, /好奇心让机器人不断探索。/);
      assert.match(stdout, /total:\s*14/);
      assert.equal(requests.length, 1);
      assert.equal(requests[0].method, "POST");
      assert.equal(requests[0].pathname, "/v1/models/gemini-test:streamGenerateContent");
      assert.equal(requests[0].query.get("alt"), "sse");
      const body = requests[0].body as { contents: Array<{ parts: Array<{ text: string }> }> };
      assert.match(body.contents[0].parts[0].text, /机器人/);
    },
  );
});
