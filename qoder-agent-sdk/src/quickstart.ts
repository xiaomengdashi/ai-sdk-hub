import { accessTokenFromEnv, query } from '@qoder-ai/qoder-agent-sdk';
import type { SDKMessage } from '@qoder-ai/qoder-agent-sdk';

export async function printMessages(
  messages: AsyncIterable<SDKMessage>,
  log: (message: string) => void = console.log,
) {
  for await (const message of messages) {
    if (message.type === 'assistant') {
      for (const block of message.message.content) {
        if (block.type === 'text') {
          log(block.text);
        } else if (block.type === 'tool_use') {
          log(`Tool: ${block.name}`);
        }
      }
    } else if (message.type === 'result') {
      log(`Done: ${message.subtype}`);
    }
  }
}

export async function runQuickstart(
  startQuery = query,
  getAuth = accessTokenFromEnv,
  log: (message: string) => void = console.log,
) {
  await printMessages(
    startQuery({
      prompt: 'Analyze the codebase, find functions without test coverage, and write unit tests for them.',
      options: {
        auth: getAuth(),
        allowedTools: ['Read', 'Write', 'Edit', 'Glob', 'Grep', 'Bash'],
        permissionMode: 'acceptEdits',
      },
    }),
    log,
  );
}

if (import.meta.main) {
  await runQuickstart();
}
