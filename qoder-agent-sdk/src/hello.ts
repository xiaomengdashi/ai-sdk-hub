import { accessTokenFromEnv, query } from '@qoder-ai/qoder-agent-sdk';

export async function runHello(
  startQuery = query,
  getAuth = accessTokenFromEnv,
  log: (message: string) => void = console.log,
) {
  for await (const message of startQuery({
    prompt: '你好！请用两三句话介绍一下你自己，以及你能通过哪些工具帮我做事。不要调用任何工具。',
    options: {
      auth: getAuth(),
      allowedTools: [],
      maxTurns: 1,
    },
  })) {
    if (message.type === 'assistant') {
      for (const block of message.message.content) {
        if (block.type === 'text') log(block.text);
      }
    } else if (message.type === 'result') {
      log(`\n[${message.subtype}] tokens: ${JSON.stringify(message.usage ?? {})}`);
    }
  }
}

if (import.meta.main) {
  await runHello();
}
