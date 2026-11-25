import fs from 'node:fs';

// Ultra-lightweight Antigravity real-time hook bridge for AI Studio HQ.
// Reads hook JSON payload from stdin, posts to local HQ server with short timeout,
// and ALWAYS outputs `{}` so Antigravity is never blocked even when the server is offline.
async function main() {
  let raw = '';
  try {
    raw = fs.readFileSync(0, 'utf8');
  } catch {
    raw = '';
  }

  let payload = {};
  try {
    payload = raw ? JSON.parse(raw) : {};
  } catch {
    payload = {};
  }

  const enriched = {
    hookEventName: payload.hookEventName || process.argv[2] || 'PostToolUse',
    cwd: payload.cwd || process.cwd(),
    workspacePaths: payload.workspacePaths || [],
    lastUserInput: payload.lastUserInput || '',
    toolCall: payload.toolCall || null,
    conversationId: payload.conversationId || '',
    hqAgentSlug: process.env.HQ_AGENT_SLUG || '',
    hqEmployeeId: process.env.HQ_EMPLOYEE_ID || '',
    hqTaskId: process.env.HQ_TASK_ID || ''
  };

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 700);
    await fetch('http://127.0.0.1:4173/api/hook-event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(enriched),
      signal: controller.signal
    });
    clearTimeout(timer);
  } catch {
    // HQ app server might not be running — fail silently
  }

  process.stdout.write('{}');
}

main().catch(() => {
  process.stdout.write('{}');
});
