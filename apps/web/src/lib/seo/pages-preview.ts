import {
  buildOgTags,
  pacificTodayIso,
  type SeoHeadInput,
  type EventDetailResponse,
  type EventListResponse
} from "@fresno-events/shared";
import { guides, guideWindow, guideItems } from "../../features/discovery/guides";
import { buildEventSeo } from "./page-seo";
import { formatPacificDateTimeLabel } from "../pacific-time";

type Context = { request: Request; env: { ASSETS: { fetch: (input: Request) => Promise<Response> } } };
const escape = (s: string) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
export function previewHtml(html: string, seo: SeoHeadInput, content: string) {
  const og = buildOgTags({ ...seo, ogImageUrl: seo.ogImageUrl ?? null });
  const head = [
    '<link data-seo-managed="true" rel="canonical" href="' + escape(og.url) + '">',
    ...Object.entries(og).map(
      ([k, v]) => '<meta data-seo-managed="true" property="og:' + k + '" content="' + escape(v) + '">'
    ),
    '<meta data-seo-managed="true" name="twitter:card" content="summary_large_image">',
    seo.noindex ? '<meta data-seo-managed="true" name="robots" content="noindex">' : "",
    seo.jsonLd
      ? '<script data-seo-managed="true" type="application/ld+json" id="seo-json-ld">' +
        JSON.stringify(seo.jsonLd).replaceAll("<", "\\u003c") +
        "</script>"
      : ""
  ].join("");
  return html
    .replace(/<title>[^<]*<\/title>/, () => "<title>" + escape(seo.title) + "</title>" + head)
    .replace(
      /<meta\s+name="description"[^>]*>/,
      () => '<meta name="description" content="' + escape(seo.description) + '">'
    )
    .replace(
      '<div id="root"></div>',
      () =>
        '<div id="root"><main><h1>' +
        escape(seo.title) +
        "</h1><p>" +
        escape(seo.description) +
        "</p>" +
        content +
        "</main></div>"
    );
}

// Only the three public routes below enter this handler. Do not pass through
// arbitrary query strings, cookies, preview hostnames or admin credentials.
export async function servePreview({ request, env }: Context) {
  const path = new URL(request.url).pathname.replace(/\/$/, "");
  const shell = await env.ASSETS.fetch(new Request(new URL("/", request.url)));
  if (!shell.ok) return shell;
  const headers = new Headers(shell.headers);
  for (const k of ["content-length", "content-encoding", "etag", "last-modified"]) headers.delete(k);
  headers.set("Cache-Control", "no-store");
  const html = await shell.text();
  const send = (body: string, status = 200) => new Response(body, { headers, status });
  try {
    const event = path.startsWith("/event/");
    const guide = path === "/free" ? "free" : "lights";
    const window = guideWindow(guide);
    const endpoint = new URL("https://api.whatupfresno.com/events");
    if (event) {
      const slug = decodeURIComponent(path.slice(7));
      if (!slug || slug === "." || slug === ".." || /[\/\\?#]/.test(slug))
        return send("Event not found", 404);
      endpoint.pathname += "/" + encodeURIComponent(slug);
    } else {
      endpoint.search = new URLSearchParams({
        from: window.from.toISOString(),
        until: window.until.toISOString(),
        limit: "50",
        guide,
        ongoing: "true"
      }).toString();
    }
    const signal = AbortSignal.timeout(3500);
    const response = await fetch(endpoint, { signal });
    if (event && response.status === 404)
      return send('<h1>Event not found</h1><a href="/?scope=weekend#upcoming">This weekend</a>', 404);
    if (!response.ok) return send(html);
    const payload = await response.json();
    if (!payload.ok) return send(html);
    if (event) {
      const detail: EventDetailResponse = payload.data;
      const { event: item, venue } = detail;
      const seo = buildEventSeo(detail, pacificTodayIso(new Date(item.startTs)));
      return send(
        previewHtml(
          html,
          seo,
          "<p>" +
            escape(formatPacificDateTimeLabel(item.startTs)) +
            " · " +
            escape(venue.name) +
            '</p><a href="/?scope=weekend#upcoming">This weekend</a>'
        )
      );
    }
    const data: EventListResponse = payload.data;
    let items = guideItems(guide, data.items);
    let cursor = data.nextCursor;
    // The preview is a short list. The client loads the entire schedule.
    for (let n = 0; cursor && items.length < 6 && n < 8; n++) {
      endpoint.searchParams.set("cursor", cursor);
      const next = await (await fetch(endpoint, { signal })).json();
      if (!next.ok) break;
      data.items.push(...next.data.items);
      items = guideItems(guide, data.items);
      cursor = next.data.nextCursor;
    }
    const links = items
      .slice(0, 8)
      .map(
        ({ event: e }) =>
          '<li><a href="/event/' +
          encodeURIComponent(e.slug) +
          '">' +
          escape(e.title + " · " + formatPacificDateTimeLabel(e.startTs)) +
          "</a></li>"
      )
      .join("");
    return send(
      previewHtml(
        html,
        { ...guides[guide], noindex: window.archive },
        (window.archive ? "<p>Archive · 2026 season</p>" : "") +
          "<ul>" +
          links +
          '</ul><a href="/?scope=weekend#upcoming">This weekend</a>'
      )
    );
  } catch {
    return send(html);
  }
}
