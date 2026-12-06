import { describe, expect, it, mock } from "bun:test";

let shouldDbFail = false;

mock.module("@/lib/db", () => ({
  db: {
    $queryRaw: async () => {
      if (shouldDbFail) throw new Error("db down");
      return [{ "?column?": 1 }];
    },
  },
}));

const { GET } = await import("@/app/api/health/route");

describe("GET /api/health", () => {
  it("returns 200 ok when database is reachable", async () => {
    shouldDbFail = false;
    const res = await GET();
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.status).toBe("ok");
    expect(body.db).toBe("ok");
  });

  it("returns 503 degraded when database is unreachable", async () => {
    shouldDbFail = true;
    const res = await GET();
    const body = await res.json();

    expect(res.status).toBe(503);
    expect(body.status).toBe("degraded");
    expect(body.db).toBe("error");
  });
});
