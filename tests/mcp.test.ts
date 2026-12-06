import { describe, expect, it, mock } from "bun:test";
import { NextRequest } from "next/server";

mock.module("@/lib/mcp/auth", () => ({
  authenticateMcpRequest: async () => null,
}));

const { POST } = await import("@/app/mcp/route");

describe("POST /mcp", () => {
  it("returns JSON-RPC parse error on invalid JSON", async () => {
    const req = new NextRequest("http://localhost:3000/mcp", {
      method: "POST",
      body: "{bad-json",
    });

    const res = await POST(req);
    const body = await res.json();

    expect(body.jsonrpc).toBe("2.0");
    expect(body.error.code).toBe(-32700);
  });

  it("handles initialize request", async () => {
    const req = new NextRequest("http://localhost:3000/mcp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2025-03-26",
          capabilities: {},
          clientInfo: { name: "test-client", version: "1.0.0" },
        },
      }),
    });

    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.id).toBe(1);
    expect(body.result.serverInfo).toBeDefined();
  });

  it("rejects unauthenticated tools/list with JSON-RPC -32001", async () => {
    const req = new NextRequest("http://localhost:3000/mcp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 2,
        method: "tools/list",
      }),
    });

    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.error.code).toBe(-32001);
  });
});
