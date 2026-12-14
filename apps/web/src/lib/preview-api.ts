// Only Pages preview deployments use the proxy. Keep production, local
// development and the admin client on their configured API origins.
const upstream = "https://api.whatupfresno.com";
export function isPagesPreview(hostname: string) {
  return /^[a-z0-9-]+\.fresno-events\.pages\.dev$/.test(hostname);
}

export function isPreview() {
  return isPagesPreview(globalThis.location?.hostname ?? "");
}

export function publicApiUrl(path: string, configuredOrigin: string) {
  const current = globalThis.location;
  if (current && isPagesPreview(current.hostname)) return new URL("/preview-api" + path, current.origin);
  return new URL(path, configuredOrigin);
}

export async function proxyPreview(request: Request) {
  const url = new URL(request.url);
  if (!isPagesPreview(url.hostname)) return new Response("Not found", { status: 404 });
  if (request.method !== "GET") return new Response("Method not allowed", { status: 405 });
  const path = url.pathname.slice("/preview-api".length);
  if (
    !url.pathname.startsWith("/preview-api/") ||
    !/^\/(?:events(?:\/(?:plan\/status|[^/]+))?|venues\/[^/]+|search|context\/local)$/.test(path)
  ) {
    return new Response("Not found", { status: 404 });
  }
  // Fixed upstream, no browser credentials, tokens, cookies or redirects.
  const target = new URL(upstream);
  target.pathname = path;
  target.search = url.search;
  let res: Response;
  try {
    res = await fetch(target, { redirect: "manual", headers: { Accept: "application/json" } });
  } catch {
    return Response.json({ ok: false, error: { message: "Preview API unavailable" } }, { status: 502 });
  }
  if (
    (res.status >= 300 && res.status < 400) ||
    !res.headers.get("content-type")?.includes("application/json")
  )
    return Response.json({ ok: false, error: { message: "Preview API unavailable" } }, { status: 502 });
  return new Response(res.body, {
    status: res.status,
    headers: { "Content-Type": "application/json", "Cache-Control": "private, no-store" }
  });
}
