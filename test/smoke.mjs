// Smoke test: start the stdio bridge, initialize, list tools, call a public docs tool.
// Usage: node test/smoke.mjs [command ...args]   (default: node dist/index.js)
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";

const [cmd, ...args] = process.argv.slice(2).length ? process.argv.slice(2) : ["node", "dist/index.js"];
const child = spawn(cmd, args, { stdio: ["pipe", "pipe", "inherit"], env: process.env });
const pending = new Map();
createInterface({ input: child.stdout }).on("line", (line) => {
  if (!line.trim()) return;
  const msg = JSON.parse(line);
  if (msg.id !== undefined && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
  }
});
let nextId = 1;
function request(method, params = {}) {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout waiting for " + method)), 30000);
    pending.set(id, (m) => { clearTimeout(timer); resolve(m); });
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
  });
}
function notify(method, params = {}) {
  child.stdin.write(JSON.stringify({ jsonrpc: "2.0", method, params }) + "\n");
}

try {
  const init = await request("initialize", {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "filesfm-mcp-smoke", version: "1.0.0" },
  });
  console.log("initialize ->", JSON.stringify(init.result?.serverInfo), "protocol", init.result?.protocolVersion);
  notify("notifications/initialized");

  const tools = await request("tools/list");
  const names = (tools.result?.tools ?? []).map((t) => t.name);
  console.log("tools/list ->", names.length, "tools; first:", names.slice(0, 3).join(", "));

  const search = await request("tools/call", { name: "filesfm_search_docs", arguments: { query: "upload" } });
  const text = search.result?.content?.[0]?.text ?? JSON.stringify(search.error ?? search.result);
  console.log("filesfm_search_docs ->", search.result?.isError ? "isError" : "ok", String(text).slice(0, 120).replace(/\s+/g, " "));

  const ok = init.result && names.length > 0 && search.result && !search.result.isError;
  console.log(ok ? "SMOKE OK" : "SMOKE FAILED");
  child.stdin.end();
  process.exit(ok ? 0 : 1);
} catch (e) {
  console.error("SMOKE FAILED:", e.message);
  child.kill();
  process.exit(1);
}
