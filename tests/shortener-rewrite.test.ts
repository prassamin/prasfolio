import { describe, expect, it, mock } from "bun:test";
import { NextRequest, NextResponse } from "next/server";
import { isInternalUrl } from "@/lib/shortener/url";

// `after` requires a request scope; stub it so the route is testable.
mock.module("next/server", () => ({
  after: () => {},
  NextRequest,
  NextResponse,
}));

mock.module("@/lib/url", () => ({
  getOrigin: async () => "https://pras.me",
}));

mock.module("@/lib/shortener/analytics", () => ({
  recordShortLinkClick: async () => {},
}));

const linkFixture = (overrides: Record<string, unknown> = {}) => ({
  id: "1",
  targetUrl: "https://pras.me/resume",
  mode: "rewrite",
  isActive: true,
  expiresAt: null,
  maxClicks: null,
  totalClicks: 0,
  ...overrides,
});

// Mutable so each test can shape the link the mocked db returns.
let currentLink: Record<string, unknown> | null = linkFixture();

mock.module("@/lib/db", () => ({
  db: {
    shortLink: {
      findUnique: async () => currentLink,
    },
  },
}));

const { GET } = await import("@/app/go/[code]/route");

describe("isInternalUrl", () => {
  it("accepts root-relative paths", () => {
    expect(isInternalUrl("/resume", "https://pras.me")).toBe(true);
    expect(isInternalUrl("/blogs/hello", "https://pras.me")).toBe(true);
  });

  it("accepts same-origin absolute URLs", () => {
    expect(isInternalUrl("https://pras.me/resume", "https://pras.me")).toBe(
      true,
    );
    expect(isInternalUrl("https://pras.me/", "https://pras.me")).toBe(true);
  });

  it("rejects external, empty, and protocol-relative URLs", () => {
    expect(isInternalUrl("https://example.com", "https://pras.me")).toBe(false);
    expect(isInternalUrl("", "https://pras.me")).toBe(false);
    expect(isInternalUrl("//example.com/path", "https://pras.me")).toBe(false);
    expect(isInternalUrl("not a url", "https://pras.me")).toBe(false);
  });
});

describe("GET /go/[code] rewrite mode", () => {
  const mockedHtml =
    '<html><head><title>MOCKED</title></head><body>Hi</body></html>';

  it("proxies internal destination, serving rewritten HTML under /go/ URL", async () => {
    currentLink = linkFixture();
    const requests: string[] = [];
    globalThis.fetch = async (input: RequestInfo | URL) => {
      requests.push(input instanceof URL ? input.toString() : String(input));
      return new Response(mockedHtml, {
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    };

    const req = new NextRequest("http://localhost:3000/go/rew?utm_source=test");
    const res = await GET(req, { params: Promise.resolve({ code: "rew" }) });

    expect(res.status).toBe(200);
    const body = await res.text();

    // Must have come from the mocked fetch, not the real network.
    expect(body).toContain("<title>MOCKED</title>");
    expect(requests.length).toBe(1);

    // Base tag injected once, right after <head>.
    expect(body).toContain('<base href="https://pras.me/">');
    expect(body.split("<base href=").length).toBe(2);

    // No fragment in the target → no hash-restore script.
    expect(body).not.toContain("replaceState");
    expect(res.headers.get("content-length")).toBe(String(body.length));

    // Incoming query params were forwarded to the destination.
    expect(requests[0]).toContain("utm_source=test");
  });

  it("restores the destination's URL fragment in the rewritten HTML", async () => {
    currentLink = linkFixture({
      targetUrl:
        "https://pras.me/share/abc123#f94d9c996a526f493e1fd080288bdf210e406e022aa272531d1a905149e5f5cc",
    });
    const requests: string[] = [];
    globalThis.fetch = async (input: RequestInfo | URL) => {
      requests.push(input instanceof URL ? input.toString() : String(input));
      return new Response(mockedHtml, {
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    };

    const req = new NextRequest("http://localhost:3000/go/demo");
    const res = await GET(req, { params: Promise.resolve({ code: "demo" }) });
    const body = await res.text();

    expect(res.status).toBe(200);
    // The key must be embedded and restored before the app reads it.
    expect(body).toContain("replaceState");
    expect(body).toContain(
      '"#f94d9c996a526f493e1fd080288bdf210e406e022aa272531d1a905149e5f5cc"',
    );
  });

  it("redirects external destination even when mode is rewrite", async () => {
    currentLink = linkFixture({ targetUrl: "https://example.com/docs" });
    const requests: string[] = [];
    globalThis.fetch = async (input: RequestInfo | URL) => {
      requests.push(input instanceof URL ? input.toString() : String(input));
      return new Response(mockedHtml);
    };

    const req = new NextRequest("http://localhost:3000/go/ext");
    const res = await GET(req, { params: Promise.resolve({ code: "ext" }) });

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("https://example.com/docs");
    expect(requests.length).toBe(0);
  });

  it("falls back to redirect when the upstream fetch fails", async () => {
    currentLink = linkFixture();
    globalThis.fetch = async () => {
      throw new Error("upstream down");
    };

    const req = new NextRequest("http://localhost:3000/go/fail");
    const res = await GET(req, { params: Promise.resolve({ code: "fail" }) });

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("https://pras.me/resume");
  });
});
