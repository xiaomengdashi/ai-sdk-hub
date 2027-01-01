import assert from "node:assert/strict";
import test from "node:test";
import { runExample, sendJson, withTestServer } from "./helpers.ts";

test("tools 示例拒绝原型链工具名和非法数字，并回传 functionResponse.error", async () => {
  let generateCalls = 0;

  await withTestServer(
    (_request, response) => {
      generateCalls++;
      if (generateCalls === 1) {
        sendJson(response, {
          candidates: [
            {
              index: 0,
              content: {
                role: "model",
                parts: [
                  { functionCall: { id: "call-prototype", name: "toString", args: {} } },
                  {
                    functionCall: {
                      id: "call-overflow",
                      name: "multiply",
                      args: { a: 1e308, b: 1e308 },
                    },
                  },
                  {
                    functionCall: {
                      id: "call-extra",
                      name: "add",
                      args: { a: 3, b: 7, c: 1 },
                    },
                  },
                  {
                    functionCall: {
                      id: "call-malformed",
                      name: "add",
                      args: { a: "3", b: 7 },
                    },
                  },
                  {
                    functionCall: {
                      id: "call-empty-key",
                      name: "add",
                      args: { a: 1, b: 2, "": 3 },
                    },
                  },
                ],
              },
              finishReason: "STOP",
            },
          ],
          modelVersion: "gemini-test",
        });
        return;
      }
      sendJson(response, {
        candidates: [
          {
            index: 0,
            content: { role: "model", parts: [{ text: "已拒绝非法工具调用。" }] },
            finishReason: "STOP",
          },
        ],
        modelVersion: "gemini-test",
      });
    },
    async ({ baseUrl, requests }) => {
      const { stdout } = await runExample("tools", baseUrl);
      assert.match(stdout, /已拒绝非法工具调用。/);
      assert.equal(requests.length, 2);

      const second = requests[1].body as {
        contents: Array<{
          role: string;
          parts: Array<{
            functionResponse?: {
              id: string;
              response: { result?: number; error?: string };
            };
          }>;
        }>;
      };
      const responses = second.contents[2].parts.map((part) => part.functionResponse!);
      assert.deepEqual(
        responses.map((item) => item.id),
        ["call-prototype", "call-overflow", "call-extra", "call-malformed", "call-empty-key"],
      );
      assert.match(responses[0].response.error ?? "", /未知工具：toString/);
      assert.match(responses[1].response.error ?? "", /有限数字/);
      assert.match(responses[2].response.error ?? "", /未声明的参数/);
      assert.match(responses[3].response.error ?? "", /需要数字参数/);
      assert.match(responses[4].response.error ?? "", /未声明的参数/);
      for (const item of responses) assert.equal(item.response.result, undefined);
    },
  );
});
