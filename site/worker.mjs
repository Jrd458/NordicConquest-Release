import downloadMap from "./download-map.json" with { type: "json" };

// The only proxied files are the exact reviewed release assets selected at build time.
// No user-supplied URL, credentials, cookies or query string are forwarded upstream.
export function createHandler(routes, fetcher = fetch) {
  return async (request, env) => {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/downloads/")) return env.ASSETS.fetch(request);
    if (!["GET", "HEAD"].includes(request.method)) return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
    const target = Object.hasOwn(routes, url.pathname) ? routes[url.pathname] : null;
    if (!target || url.search) return new Response("Download not found", { status: 404 });
    const headers = new Headers({ "User-Agent": "NordicConquest-Downloads", "Accept-Encoding": "identity" });
    if (request.headers.has("Range")) {
      const range = request.headers.get("Range");
      if (!/^bytes=(?:\d+-\d*|-\d+)$/.test(range)) return new Response("Invalid range", { status: 416 });
      headers.set("Range", range);
    }
    try {
      const upstream = await fetcher(target, { method: request.method, headers, redirect: "follow" });
      if (![200, 206, 416].includes(upstream.status)) {
        await upstream.body?.cancel();
        return new Response("Download temporarily unavailable. Please try again later.", { status: 502 });
      }
      const outgoing = new Headers({ "X-Content-Type-Options": "nosniff", "Cache-Control": "public, max-age=300" });
      for (const name of ["Content-Length", "Content-Range", "Accept-Ranges", "ETag", "Last-Modified"]) {
        if (upstream.headers.has(name)) outgoing.set(name, upstream.headers.get(name));
      }
      const name = url.pathname.split("/").at(-1);
      outgoing.set("Content-Type", name.endsWith(".txt") ? "text/plain; charset=utf-8" : "application/octet-stream");
      outgoing.set("Content-Disposition", `attachment; filename="${name}"`);
      // Stream the binary; never buffer a self-contained launcher in Worker memory.
      return new Response(request.method === "HEAD" ? null : upstream.body, { status: upstream.status, headers: outgoing });
    } catch {
      return new Response("Download temporarily unavailable. Please try again later.", { status: 502 });
    }
  };
}
export default { fetch: createHandler(downloadMap) };
