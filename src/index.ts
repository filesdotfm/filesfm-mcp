#!/usr/bin/env node
/**
 * filesfm-mcp: a local stdio bridge to the official hosted Files.fm MCP server.
 *
 * MCP clients that only launch local stdio servers start this program. Every
 * JSON-RPC message from the client is forwarded unchanged to the hosted
 * Files.fm MCP endpoint (Streamable HTTP, POST), and every response is written
 * back to stdout. The bridge adds no tools of its own.
 *
 * Environment variables:
 *   FILESFM_USER_ID    Files.fm user ID of an API key (optional)
 *   FILESFM_API_TOKEN  Files.fm API token of type API or ALL (optional)
 *   FILESFM_MCP_URL    Override the endpoint (default https://files.fm/mcp)
 *
 * When both FILESFM_USER_ID and FILESFM_API_TOKEN are set, requests carry
 *   Authorization: Bearer <FILESFM_USER_ID>:<FILESFM_API_TOKEN>
 * Without them, only the public documentation tools work.
 */
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { JSONRPCMessage } from "@modelcontextprotocol/sdk/types.js";
import { readFileSync } from "node:fs";

const VERSION: string = (() => {
  try {
    const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
    return typeof pkg.version === "string" ? pkg.version : "0.0.0";
  } catch {
    return "0.0.0";
  }
})();

const args = process.argv.slice(2);
if (args.includes("--help") || args.includes("-h")) {
  process.stdout.write(
    [
      "filesfm-mcp " + VERSION,
      "Local stdio bridge to the hosted Files.fm MCP server (https://files.fm/mcp).",
      "",
      "Usage: npx -y filesfm-mcp",
      "",
      "Environment:",
      "  FILESFM_USER_ID    Files.fm user ID of your API key",
      "  FILESFM_API_TOKEN  Files.fm API token (type API or ALL)",
      "  FILESFM_MCP_URL    Optional endpoint override (default https://files.fm/mcp)",
      "",
      "Create API keys at https://files.fm/account#api_keys (paid plans and business accounts).",
      "Docs: https://files.fm/api/docs/filesfm_mcp.md",
      "",
    ].join("\n"),
  );
  process.exit(0);
}
if (args.includes("--version") || args.includes("-v")) {
  process.stdout.write(VERSION + "\n");
  process.exit(0);
}

const log = (...parts: unknown[]) => console.error("[filesfm-mcp]", ...parts);

const endpoint = new URL(process.env.FILESFM_MCP_URL?.trim() || "https://files.fm/mcp");
const userId = process.env.FILESFM_USER_ID?.trim();
const apiToken = process.env.FILESFM_API_TOKEN?.trim();

const headers: Record<string, string> = {
  "User-Agent": "filesfm-mcp/" + VERSION + " (stdio bridge)",
};
if (userId && apiToken) {
  headers["Authorization"] = "Bearer " + userId + ":" + apiToken;
} else if (userId || apiToken) {
  log("Only one of FILESFM_USER_ID / FILESFM_API_TOKEN is set; continuing without credentials (public documentation tools only).");
} else {
  log("No FILESFM_USER_ID / FILESFM_API_TOKEN set; only the public documentation tools will work.");
}

const stdio = new StdioServerTransport();
/**
 * The hosted server answers unauthenticated or forbidden private calls with
 * HTTP 401/403 and a JSON-RPC error body. The SDK turns non-2xx responses into
 * transport errors, which would lose the server's explanation. This bridge uses
 * API keys rather than OAuth, so it re-labels such JSON-RPC error responses as
 * HTTP 200 and lets them flow back to the client unchanged.
 */
const passthroughFetch: typeof fetch = async (input, init) => {
  const response = await fetch(input, init);
  if ((response.status === 401 || response.status === 403) &&
      (response.headers.get("content-type") || "").includes("application/json")) {
    const body = await response.text();
    try {
      const parsed = JSON.parse(body);
      const items = Array.isArray(parsed) ? parsed : [parsed];
      if (items.length > 0 && items.every((m) => m && m.jsonrpc === "2.0" && m.error)) {
        const h = new Headers(response.headers);
        h.delete("content-length");
        h.delete("content-encoding");
        return new Response(body, { status: 200, statusText: "OK", headers: h });
      }
    } catch {
      /* not JSON: fall through */
    }
    return new Response(body, { status: response.status, statusText: response.statusText, headers: response.headers });
  }
  return response;
};

const remote = new StreamableHTTPClientTransport(endpoint, {
  requestInit: { headers },
  fetch: passthroughFetch,
});

let closing = false;
async function shutdown(code = 0): Promise<void> {
  if (closing) return;
  closing = true;
  try {
    await remote.close();
  } catch {
    /* ignore */
  }
  try {
    await stdio.close();
  } catch {
    /* ignore */
  }
  process.exit(code);
}

stdio.onmessage = (message: JSONRPCMessage) => {
  remote.send(message).catch((err: unknown) => {
    log("Failed to forward message to " + endpoint.href + ":", err instanceof Error ? err.message : err);
    // Surface request failures to the client as a JSON-RPC error so it does not hang.
    if ("id" in message && message.id !== undefined && "method" in message) {
      stdio
        .send({
          jsonrpc: "2.0",
          id: message.id,
          error: {
            code: -32000,
            message: "filesfm-mcp bridge could not reach " + endpoint.href + ": " + (err instanceof Error ? err.message : String(err)),
          },
        } as JSONRPCMessage)
        .catch(() => undefined);
    }
  });
};
remote.onmessage = (message: JSONRPCMessage) => {
  stdio.send(message).catch((err: unknown) => log("Failed to write to stdout:", err instanceof Error ? err.message : err));
};

stdio.onerror = (err) => log("stdio error:", err.message);
remote.onerror = (err) => log("remote error:", err.message);
stdio.onclose = () => void shutdown(0);
remote.onclose = () => void shutdown(0);
process.on("SIGINT", () => void shutdown(0));
process.on("SIGTERM", () => void shutdown(0));

await remote.start();
await stdio.start();
