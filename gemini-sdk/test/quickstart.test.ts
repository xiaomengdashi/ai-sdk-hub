import assert from "node:assert/strict";
import test from "node:test";
import { runExample, sendJson, withTestServer } from "./helpers.ts";

test("quickstart 示例调用 generateContent 并打印回答与 token 用量", async () => {
  await withTestServer(
    (_request, response) => {
      sendJson(response, {
        candidates: [
          {
            index: 0,
            content: { role: "model", parts: [{ text: "天空是蓝色的。" }] },
            finishReason: "STOP",
          },
        ],
        usageMetadata: {
          promptTokenCount: 6,
          candidatesTokenCount: 8,
          totalTokenCount: 14,
        },
        modelVersion: "gemini-test",
      });
    },
    async ({ baseUrl, requests }) => {
      const { stdout } = await runExample("quickstart", baseUrl);
      assert.match(stdout, /天空是蓝色的。/);
      assert.match(stdout, /total:\s*14/);
      assert.equal(requests.length, 1);
      assert.equal(requests[0].method, "POST");
      assert.equal(requests[0].pathname, "/v1/models/gemini-test:generateContent");
      const body = requests[0].body as { contents: Array<{ parts: Array<{ text: string }> }> };
      assert.match(body.contents[0].parts[0].text, /天空/);
    },
  );
});
