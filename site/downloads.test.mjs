import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { makeReleaseData, brandDownloads } from "./write-release-data.mjs";
import { createHandler } from "./worker.mjs";
import { assetUrl, presentRelease } from "./dist/main.js";
const route = "/downloads/v0.1.9/NordicConquestLauncher-v0.1.1.exe";
const upstream = "https://github.com/Jrd458/NordicConquest-Release/releases/download/v0.1.9/NordicConquestLauncher-v0.1.1.exe";
test("standalone launcher is preferred and only its own hash-bound scan is used", () => {
  const hash = "A".repeat(64);
  const asset = name => ({ name, browser_download_url: `https://github.com/Jrd458/NordicConquest-Release/releases/download/v0.1.9/${name}` });
  const release = { tag_name: "v0.1.9", assets: [asset("NordicConquestLauncher-v0.1.1.exe"), asset("NordicConquestLauncher-Portable-v0.1.1.zip"), asset("SHA256SUMS.txt")] };
  const args = [release, { version: "0.1.9", bannerlordVersion: "1.5.7" }, `${hash}  NordicConquestLauncher-v0.1.1.exe`];
  const report = { package: "NordicConquestLauncher-v0.1.1.exe", packageSha256: hash, authenticode: "Unsigned", defenderScan: "Passed" };
  assert.equal(makeReleaseData(...args, report).defenderScan, "NotReported");
  const { data, routes } = brandDownloads(makeReleaseData(...args, null, report));
  assert.equal(data.format, "exe"); assert.equal(data.signature, "Unsigned"); assert.equal(data.defenderScan, "Passed");
  assert.equal(data.launcherUrl, `https://nordicconquest.uk${route}`);
  assert.equal(routes[route], upstream);
  assert.doesNotMatch(JSON.stringify(data), /github|Jrd458/i);
  assert.ok(assetUrl(data.launcherUrl)); assert.equal(assetUrl(upstream), null);
  const nodes = new Map(); const document = { getElementById: id => { if (!nodes.has(id)) nodes.set(id, {}); return nodes.get(id); } };
  assert.equal(presentRelease(data, document), true);
  assert.equal(nodes.get("download-link").textContent, "Download launcher EXE");
  assert.match(nodes.get("install-launcher").textContent, /No ZIP/);
});
test("download streams from the fixed upstream without redirect or upstream headers", async () => {
  let options;
  const handler = createHandler({ [route]: upstream }, async (url, opts) => {
    assert.equal(url, upstream); options = opts;
    return new Response("EXE", { headers: { "Content-Length": "3", "Location": upstream, "Set-Cookie": "private", "Server": "GitHub" } });
  });
  const response = await handler(new Request(`https://nordicconquest.uk${route}`, { headers: { Cookie: "do-not-forward", Authorization: "do-not-forward" } }), {});
  assert.equal(response.status, 200); assert.equal(await response.text(), "EXE");
  assert.equal(response.headers.get("Location"), null); assert.equal(response.headers.get("Set-Cookie"), null);
  assert.equal(options.headers.get("Authorization"), null); assert.equal(options.headers.get("Cookie"), null);
  assert.match(response.headers.get("Content-Disposition"), /attachment/);
});
test("proxy rejects unlisted URLs, query strings, POSTs and multi-range requests", async () => {
  let calls = 0;
  const handler = createHandler({ [route]: upstream }, async () => { calls++; throw new Error("should not fetch"); });
  for (const [path, options, status] of [["/downloads/unknown.exe", {}, 404], [route + "?url=https://attacker.invalid", {}, 404], [route, { method: "POST" }, 405], [route, { headers: { Range: "bytes=0-1,3-4" } }, 416]]) {
    assert.equal((await handler(new Request(`https://nordicconquest.uk${path}`, options), {})).status, status);
  }
  assert.equal(calls, 0);
});
test("HEAD/range requests work and errors do not disclose the hosting URL", async () => {
  const handler = createHandler({ [route]: upstream }, async (url, options) => {
    assert.equal(options.headers.get("Range"), "bytes=0-1");
    return new Response(null, { status: 206, headers: { "Content-Range": "bytes 0-1/3" } });
  });
  const response = await handler(new Request(`https://nordicconquest.uk${route}`, { method: "HEAD", headers: { Range: "bytes=0-1" } }), {});
  assert.equal(response.status, 206); assert.equal(await response.text(), "");
  const bad = createHandler({ [route]: upstream }, async () => new Response(upstream, { status: 403 }));
  const failure = await bad(new Request(`https://nordicconquest.uk${route}`), {});
  assert.equal(failure.status, 502); assert.doesNotMatch(await failure.text(), /github|Jrd458/);
});
test("browser assets contain no project owner or repository links", async () => {
  for (const name of ["index.html", "main.js"]) {
    const content = await readFile(new URL(`./dist/${name}`, import.meta.url), "utf8");
    assert.doesNotMatch(content, /Jrd458|NordicConquest-Release/);
  }
});
