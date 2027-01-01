import assert from "node:assert/strict";
import test from "node:test";
import { runExample, sendJson, withTestServer } from "./helpers.ts";

test("tools 示例执行 add、multiply 并把函数结果回传给 Gemini", async () => {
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
                  { functionCall: { id: "call-add", name: "add", args: { a: 3, b: 7 } } },
                ],
              },
              finishReason: "STOP",
            },
          ],
          modelVersion: "gemini-test",
        });
        return;
      }
      if (generateCalls === 2) {
        sendJson(response, {
          candidates: [
            {
              index: 0,
              content: {
                role: "model",
                parts: [
                  {
                    functionCall: {
                      id: "call-multiply",
                      name: "multiply",
                      args: { a: 10, b: 2 },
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
            content: { role: "model", parts: [{ text: "结果是 20。" }] },
            finishReason: "STOP",
          },
        ],
        usageMetadata: {
          promptTokenCount: 30,
          candidatesTokenCount: 5,
          totalTokenCount: 35,
        },
        modelVersion: "gemini-test",
      });
    },
    async ({ baseUrl, requests }) => {
      const { stdout } = await runExample("tools", baseUrl);
      assert.match(stdout, /\[turn 0\] 调用 add/);
      assert.match(stdout, /\[turn 1\] 调用 multiply/);
      assert.match(stdout, /结果是 20。/);
      assert.equal(requests.length, 3);

      for (const request of requests) {
        assert.equal(request.method, "POST");
        assert.equal(request.pathname, "/v1/models/gemini-test:generateContent");
      }

      const first = requests[0].body as {
        contents: Array<{ role: string; parts: Array<{ text?: string }> }>;
        tools: Array<{ functionDeclarations: Array<{ name: string }> }>;
        toolConfig: { functionCallingConfig: { mode: string } };
      };
      assert.match(first.contents[0].parts[0].text ?? "", /3 加 7/);
      assert.deepEqual(
        first.tools[0].functionDeclarations.map((item) => item.name),
        ["add", "multiply"],
      );
      assert.equal(first.toolConfig.functionCallingConfig.mode, "AUTO");

      const second = requests[1].body as {
        contents: Array<{
          role: string;
          parts: Array<{
            functionCall?: { name: string };
            functionResponse?: { name: string; response: { result?: number } };
          }>;
        }>;
      };
      assert.equal(second.contents[1].role, "model");
      assert.equal(second.contents[1].parts[0].functionCall?.name, "add");
      assert.equal(second.contents[2].role, "user");
      assert.equal(second.contents[2].parts[0].functionResponse?.name, "add");
      assert.equal(second.contents[2].parts[0].functionResponse?.response.result, 10);

      const third = requests[2].body as typeof second;
      assert.equal(third.contents[3].parts[0].functionCall?.name, "multiply");
      assert.equal(third.contents[4].parts[0].functionResponse?.response.result, 20);
    },
  );
});
