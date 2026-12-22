#!/usr/bin/env node
// A stand-in for the `hc` command, for the test that runs the whole bridge on herdr-core's
// way of speaking: `hc --version`, and `hc connect`, the API as JSON-RPC over standard input
// and output, a message a line. Its answers come from tests/standin/core.mjs and its made-up
// fleet is kept in the file STANDIN_CORE names, read before each request and written after.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { answer, madeUpState } from './core.mjs';

const file = process.env.STANDIN_CORE;
const load = () => (file && existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : madeUpState());
if (process.argv[2] === '--version') console.log(`hc ${load().version}`);
else if (process.argv[2] === 'connect') {
  for await (const line of createInterface({ input: process.stdin })) {
    if (!line.trim()) continue;
    const request = JSON.parse(line);
    const state = load();
    let reply;
    try {
      reply = { jsonrpc: '2.0', id: request.id, result: answer(state, request.method, request.params ?? {}) };
    } catch (error) {
      reply = { jsonrpc: '2.0', id: request.id, error: error.rpc ?? { code: -32603, message: error.message, data: { kind: 'internal', hint: '' } } };
    }
    if (file) writeFileSync(file, JSON.stringify(state));
    process.stdout.write(`${JSON.stringify(reply)}\n`);
  }
} else {
  console.error('error: the stand-in hc does only --version and connect');
  process.exitCode = 2;
}
