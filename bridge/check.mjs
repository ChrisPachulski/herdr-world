// Prints what the running bridge sees, one line per machine.
//
//   node bridge/check.mjs [seconds to listen, default 8]
const port = Number(process.env.PORT || 4180);
const base = `http://127.0.0.1:${port}`;
const listenFor = (Number(process.argv[2]) || 8) * 1000;
const LABEL = { blocked: 'need you', done: 'finished', unknown: 'unsure', working: 'working', idle: 'standing by' };

try {
  const page = await (await fetch(`${base}/`)).text();
  const token = page.match(/herdr-world-token" content="([0-9a-f]+)"/)?.[1];
  const response = await fetch(`${base}/events?t=${token}`);
  if (!response.ok) throw new Error(`the bridge answered ${response.status}`);
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const deadline = Date.now() + listenFor;
  let buffer = '';
  let latest = null;
  while (Date.now() < deadline) {
    const chunk = await Promise.race([reader.read(), new Promise((resolve) => setTimeout(() => resolve(null), deadline - Date.now()))]);
    if (!chunk || chunk.done) break;
    buffer += decoder.decode(chunk.value, { stream: true });
    const events = buffer.split('\n\n');
    buffer = events.pop();
    for (const event of events) if (event.startsWith('data: ')) latest = JSON.parse(event.slice(6));
  }
  reader.cancel().catch(() => {});
  if (!latest) throw new Error('the bridge sent nothing');
  console.log(`herdr-world on ${latest.host}, port ${port}`);
  for (const machine of latest.machines) {
    const agents = machine.workspaces.flatMap((workspace) => workspace.agents);
    const counts = Object.entries(LABEL).map(([status, label]) => [agents.filter((agent) => agent.status === status).length, label]).filter(([count]) => count).map(([count, label]) => `${count} ${label}`);
    const where = machine.source === 'local' ? 'this machine' : machine.source === 'remote' ? 'saved machine' : 'not set up';
    console.log(`  ${machine.name.padEnd(17)} ${where.padEnd(14)} ${machine.online ? `${agents.length} agent${agents.length === 1 ? '' : 's'}${counts.length ? ` (${counts.join(', ')})` : ''}` : `no signal: ${machine.error}`}${machine.berthedBy ? `  ·  ships given by ${machine.berthedBy}` : ''}`);
  }
  process.exit(0);
} catch (error) {
  console.error(`FAILED: could not read the bridge on port ${port}: ${error.message}`);
  process.exit(1);
}
