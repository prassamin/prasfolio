import { describe, expect, it, mock } from "bun:test";

mock.module("@/lib/url", () => ({
  getOrigin: async () => "https://pras.me",
  getCurrentUrl: async () => "https://pras.me/",
}));

mock.module("@/lib/source", () => ({
  source: {
    getPages: () => [
      { url: "/blogs", slugs: [], data: { updatedAt: "2026-01-01" } },
      {
        url: "/blogs/concurrency",
        slugs: ["concurrency"],
        data: { updatedAt: "2026-01-02" },
      },
    ],
  },
  projectSource: {
    getPages: () => [
      { url: "/projects", slugs: [], data: { updatedAt: "2026-01-01" } },
      {
        url: "/projects/envdrop",
        slugs: ["envdrop"],
        data: { updatedAt: "2026-01-03" },
      },
    ],
  },
}));

const { default: robots } = await import("@/app/robots");
const { default: sitemap } = await import("@/app/sitemap");

describe("Public SEO routes", () => {
  it("robots.txt allows public pages and disallows admin/api", async () => {
    const res = await robots();
    expect(res.sitemap).toBe("https://pras.me/sitemap.xml");
    expect(res.rules).toEqual({
      userAgent: "*",
      allow: "/",
      disallow: ["/admin/", "/api/"],
    });
  });

  it("sitemap.xml includes canonical public routes without /contact", async () => {
    const entries = await sitemap();
    const urls = entries.map((e) => e.url);

    expect(urls).toContain("https://pras.me");
    expect(urls).toContain("https://pras.me/about");
    expect(urls).toContain("https://pras.me/projects");
    expect(urls).toContain("https://pras.me/blogs");
    expect(urls).toContain("https://pras.me/resume");
    expect(urls).toContain("https://pras.me/blogs/concurrency");
    expect(urls).toContain("https://pras.me/projects/envdrop");
    expect(urls).not.toContain("https://pras.me/contact");
  });
});
