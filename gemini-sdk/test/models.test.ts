import assert from "node:assert/strict";
import test from "node:test";
import { runExample, sendJson, withTestServer } from "./helpers.ts";

test("models 示例从配置端点读取并打印 Gemini 模型名", async () => {
  await withTestServer(
    (_request, response) => {
      sendJson(response, {
        models: [
          {
            name: "models/gemini-test",
            version: "001",
            displayName: "Gemini Test",
            description: "测试模型",
            inputTokenLimit: 1000,
            outputTokenLimit: 1000,
            supportedGenerationMethods: ["generateContent"],
          },
        ],
      });
    },
    async ({ baseUrl, requests }) => {
      const { stdout } = await runExample("models", baseUrl);
      assert.match(stdout, /models\/gemini-test/);
      assert.equal(requests.length, 1);
      assert.equal(requests[0].method, "GET");
      assert.equal(requests[0].pathname, "/v1/models");
    },
  );
});
