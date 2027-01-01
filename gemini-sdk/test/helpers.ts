import { execFile } from "node:child_process";
import { once } from "node:events";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const projectRoot = fileURLToPath(new URL("../", import.meta.url));

export interface RecordedRequest {
  method: string;
  pathname: string;
  query: URLSearchParams;
  body: unknown;
  headers: IncomingMessage["headers"];
}

export interface TestServer {
  baseUrl: string;
  requests: RecordedRequest[];
}

export function sendJson(response: ServerResponse, body: unknown, status = 200): void {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(body));
}

export function sendSse(response: ServerResponse, chunks: unknown[]): void {
  response.writeHead(200, { "content-type": "text/event-stream" });
  for (const chunk of chunks) {
    response.write(`data: ${JSON.stringify(chunk)}\n\n`);
  }
  response.end();
}

export async function withTestServer(
  handler: (request: RecordedRequest, response: ServerResponse) => void,
  run: (server: TestServer) => Promise<void>,
): Promise<void> {
  const requests: RecordedRequest[] = [];
  const server = createServer(async (request, response) => {
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(Buffer.from(chunk));
    const text = Buffer.concat(chunks).toString("utf8");
    const url = new URL(request.url ?? "/", "http://localhost");
    requests.push({
      method: request.method ?? "GET",
      pathname: url.pathname,
      query: url.searchParams,
      body: text ? JSON.parse(text) : undefined,
      headers: request.headers,
    });
    handler(requests.at(-1)!, response);
  });

  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("测试服务器未获得端口");

  try {
    await run({ baseUrl: `http://127.0.0.1:${address.port}`, requests });
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

export async function runExample(name: string, baseUrl: string) {
  return execFileAsync(process.execPath, [`src/${name}.ts`], {
    cwd: projectRoot,
    env: {
      ...process.env,
      THIRD_PARTY_BASE_URL: baseUrl,
      THIRD_PARTY_API_KEY: "test-key",
      THIRD_PARTY_MODEL: "gemini-test",
    },
    timeout: 20_000,
    maxBuffer: 1024 * 1024,
  });
}
