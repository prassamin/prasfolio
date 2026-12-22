import { after, NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { recordShortLinkClick } from "@/lib/shortener/analytics";
import { isInternalUrl } from "@/lib/shortener/url";
import { getOrigin } from "@/lib/url";

const REWRITE_TIMEOUT_MS = 20_000;
const REWRITE_MAX_HTML_BYTES = 25 * 1024 * 1024;

/**
 * Builds the tags injected right after `<head>`:
 * - `<base href="…">` so relative asset/navigation URLs resolve against the
 *   destination origin instead of `/go/…`.
 * - A tiny inline script that restores the destination's URL fragment (`#…`)
 *   when the visitor didn't include one. Fragments are never sent to servers,
 *   so without this a rewritten URL like `/share/abc#key` loses its key.
 */
function buildHeadInjections(origin: string, hash: string): string {
  let out = `<base href="${origin}/">`;
  if (hash) {
    const safeHash = JSON.stringify(hash).replace(/<\/script/gi, "<\\/script");
    out += `<script>(function(){if(!location.hash){var h=${safeHash};try{history.replaceState(null,"",location.pathname+location.search+h)}catch(e){location.hash=h}}})();</script>`;
  }
  return out;
}

function injectHeadTags(html: string, origin: string, hash: string): string {
  const injections = buildHeadInjections(origin, hash);
  const headMatch = html.match(/<head(?:\s[^>]*)?>/i);
  if (headMatch?.index !== undefined) {
    const at = headMatch.index + headMatch[0].length;
    return html.slice(0, at) + injections + html.slice(at);
  }
  return injections + html;
}

/**
 * Proxies the destination page under the original `/go/[code]` URL.
 * Only called for internal (same-site) destinations. Returns `null` when the
 * destination cannot be fetched, so the caller can fall back to a redirect.
 */
async function rewriteDestination(
  targetUrl: string,
  origin: string,
  request: NextRequest,
): Promise<Response | null> {
  let target: URL;
  try {
    target = new URL(targetUrl, origin);
  } catch {
    return null;
  }

  // Append incoming query params to the destination.
  const incoming = request.nextUrl.searchParams;
  if (incoming.size > 0) {
    for (const [key, value] of incoming) {
      target.searchParams.set(key, value);
    }
  }

  const headers = new Headers();
  headers.set(
    "user-agent",
    request.headers.get("user-agent") ??
      "Mozilla/5.0 (compatible; PRASfolio/2.0)",
  );
  const accept = request.headers.get("accept");
  if (accept) headers.set("accept", accept);
  const acceptLanguage = request.headers.get("accept-language");
  if (acceptLanguage) headers.set("accept-language", acceptLanguage);
  // Never forward cookies upstream.

  let res: Response;
  try {
    res = await fetch(target, {
      headers,
      redirect: "follow",
      signal: AbortSignal.timeout(REWRITE_TIMEOUT_MS),
      cache: "no-store",
    });
  } catch {
    return null;
  }

  if (!res.ok) return null;

  const contentType = res.headers.get("content-type") ?? "";
  const outHeaders = new Headers({ "cache-control": "no-store" });

  if (/text\/html|application\/xhtml\+xml/i.test(contentType)) {
    const body = await res.arrayBuffer();

    // Extremely large HTML: pass through without base injection.
    if (body.byteLength > REWRITE_MAX_HTML_BYTES) {
      outHeaders.set("content-type", contentType || "text/html; charset=utf-8");
      return new Response(body, { status: 200, headers: outHeaders });
    }

    const html = new TextDecoder().decode(body);
    const rewritten = injectHeadTags(html, target.origin, target.hash);
    const encoded = new TextEncoder().encode(rewritten);
    outHeaders.set("content-type", "text/html; charset=utf-8");
    outHeaders.set("content-length", String(encoded.byteLength));
    return new Response(encoded, { status: 200, headers: outHeaders });
  }

  // Non-HTML (PDF, images, zip, …): stream through untouched.
  outHeaders.set("content-type", contentType || "application/octet-stream");
  return new Response(res.body, { status: 200, headers: outHeaders });
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ code: string }> },
) {
  const { code } = await context.params;
  const origin = await getOrigin();
  if (!code || typeof code !== "string") {
    return NextResponse.redirect(new URL("/not-found", origin), 307);
  }

  const link = await db.shortLink.findUnique({
    where: { code },
    select: {
      id: true,
      targetUrl: true,
      mode: true,
      isActive: true,
      expiresAt: true,
      maxClicks: true,
      totalClicks: true,
    },
  });

  const isExpired =
    link?.expiresAt !== null &&
    link?.expiresAt !== undefined &&
    link.expiresAt.getTime() <= Date.now();

  const isLimitReached =
    link?.maxClicks !== null &&
    link?.maxClicks !== undefined &&
    link.totalClicks >= link.maxClicks;

  if (!link || !link.isActive || isExpired || isLimitReached) {
    return NextResponse.redirect(new URL("/not-found", origin), {
      status: 307,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const reqHeaders = new Headers(request.headers);
  const searchParams = new URLSearchParams(request.nextUrl.searchParams);
  const isPrefetch =
    reqHeaders.get("purpose") === "prefetch" ||
    reqHeaders.get("sec-purpose") === "prefetch" ||
    reqHeaders.has("next-router-prefetch") ||
    reqHeaders.has("x-middleware-prefetch");

  if (!isPrefetch) {
    after(async () => {
      await recordShortLinkClick({
        shortLinkId: link.id,
        headers: reqHeaders,
        searchParams,
      });
    });
  }

  // Rewrite (proxy) mode only applies to this site's own URLs. External
  // destinations always redirect, regardless of the stored mode.
  if (link.mode === "rewrite" && isInternalUrl(link.targetUrl, origin)) {
    const rewritten = await rewriteDestination(link.targetUrl, origin, request);
    if (rewritten) return rewritten;

    console.error(
      `[shortener] rewrite failed for /go/${code}, falling back to redirect`,
    );
  }

  return NextResponse.redirect(link.targetUrl, {
    status: 307,
    headers: { "Cache-Control": "no-store" },
  });
}
