var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// download-map.json
var download_map_default = {
  "/downloads/v0.1.8/NordicConquestLauncher-Portable-v0.1.0.zip": "https://github.com/Jrd458/NordicConquest-Release/releases/download/v0.1.8/NordicConquestLauncher-Portable-v0.1.0.zip",
  "/downloads/v0.1.8/SHA256SUMS.txt": "https://github.com/Jrd458/NordicConquest-Release/releases/download/v0.1.8/SHA256SUMS.txt"
};

// worker.mjs
function createHandler(routes, fetcher = fetch) {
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
      for (const name2 of ["Content-Length", "Content-Range", "Accept-Ranges", "ETag", "Last-Modified"]) {
        if (upstream.headers.has(name2)) outgoing.set(name2, upstream.headers.get(name2));
      }
      const name = url.pathname.split("/").at(-1);
      outgoing.set("Content-Type", name.endsWith(".txt") ? "text/plain; charset=utf-8" : "application/octet-stream");
      outgoing.set("Content-Disposition", `attachment; filename="${name}"`);
      return new Response(request.method === "HEAD" ? null : upstream.body, { status: upstream.status, headers: outgoing });
    } catch {
      return new Response("Download temporarily unavailable. Please try again later.", { status: 502 });
    }
  };
}
__name(createHandler, "createHandler");
var worker_default = { fetch: createHandler(download_map_default) };
export {
  createHandler,
  worker_default as default
};
//# sourceMappingURL=worker.js.map
