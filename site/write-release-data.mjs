import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
const repo = "Jrd458/NordicConquest-Release";
export function upstreamAssetUrl(value) {
  try { const url = new URL(value); return url.protocol === "https:" && url.hostname === "github.com" && !url.username && !url.password && !url.search && !url.hash && url.pathname.startsWith(`/${repo}/releases/download/`) ? url.href : null; }
  catch { return null; }
}
export function makeReleaseData(release, manifest, checksums, security = null, standaloneSecurity = null) {
  if (!release) return { available: false, reason: "No published player release is available yet." };
  if (release.draft || release.prerelease || !/^v\d+\.\d+\.\d+$/.test(release.tag_name)) throw new Error("A stable mod release is required.");
  if (manifest.version !== release.tag_name.slice(1) || !/^\d+\.\d+\.\d+$/.test(manifest.bannerlordVersion)) throw new Error("Release manifest version mismatch.");
  const standalone = release.assets.filter(a => /^NordicConquestLauncher-v\d+\.\d+\.\d+\.exe$/.test(a.name));
  if (standalone.length > 1) throw new Error("More than one standalone launcher.");
  const portable = standalone.length ? standalone : release.assets.filter(a => /^NordicConquestLauncher-Portable-v\d+\.\d+\.\d+\.zip$/.test(a.name));
  if (standalone.length) security = standaloneSecurity;
  const sums = release.assets.filter(a => a.name === "SHA256SUMS.txt");
  if (portable.length !== 1 || sums.length !== 1) throw new Error("Expected one launcher ZIP and checksum file.");
  for (const asset of [...portable, ...sums]) {
    const expected = `https://github.com/${repo}/releases/download/${release.tag_name}/${asset.name}`;
    if (upstreamAssetUrl(asset.browser_download_url) !== expected) throw new Error("Unexpected asset host or release tag.");
  }
  const hashes = new Map();
  for (const line of checksums.trim().split(/\r?\n/)) {
    const match = /^([a-fA-F0-9]{64})  ([A-Za-z0-9._-]+)$/.exec(line);
    if (!match || hashes.has(match[2])) throw new Error("Invalid or duplicated checksum record.");
    hashes.set(match[2], match[1].toUpperCase());
  }
  const checksum = hashes.get(portable[0].name);
  if (!checksum) throw new Error("Launcher checksum missing.");
  const bound = security?.package === portable[0].name && security.packageSha256?.toUpperCase() === checksum;
  return { available: true, tag: release.tag_name, modVersion: manifest.version, launcherVersion: portable[0].name.match(/-v(\d+\.\d+\.\d+)\.(?:zip|exe)$/)[1], format: standalone.length ? "exe" : "zip",
    bannerlordVersion: manifest.bannerlordVersion, launcherUrl: portable[0].browser_download_url, checksumsUrl: sums[0].browser_download_url,
    launcherSha256: checksum, signature: bound && ["Valid", "Unsigned"].includes(security.authenticode) ? security.authenticode : "NotReported",
    defenderScan: bound && security.defenderScan === "Passed" ? "Passed" : "NotReported" };
}
async function jsonText(url, limit, token) {
  const headers = { "User-Agent": "NordicConquest-Pages", Accept: "application/vnd.github+json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(30000) });
  if (response.status === 404 && url.endsWith("/releases/latest")) return null;
  if (!response.ok) throw new Error(`GitHub metadata request failed (${response.status}).`);
  const parts = []; let length = 0;
  for await (const part of response.body) { length += part.length; if (length > limit) throw new Error("Release metadata exceeds its size budget."); parts.push(part); }
  return Buffer.concat(parts).toString("utf8").replace(/^\uFEFF/, "");
}
async function liveData() {
  const raw = await jsonText(`https://api.github.com/repos/${repo}/releases/latest`, 4 * 1024 * 1024, process.env.GH_TOKEN);
  if (!raw) return makeReleaseData(null);
  const release = JSON.parse(raw);
  const get = async (name, optional = false) => {
    const assets = release.assets.filter(a => a.name === name);
    if (optional && assets.length === 0) return null;
    if (assets.length !== 1 || !upstreamAssetUrl(assets[0].browser_download_url) || !assets[0].browser_download_url.includes(`/releases/download/${release.tag_name}/`)) throw new Error("Required metadata asset is missing or untrusted.");
    return jsonText(assets[0].browser_download_url, name === "manifest.json" ? 32 * 1024 * 1024 : 65536);
  };
  const [manifest, sums, security, standalone] = await Promise.all([get("manifest.json"), get("SHA256SUMS.txt"), get("launcher-security.json", true), get("launcher-standalone-security.json", true)]);
  return makeReleaseData(release, JSON.parse(manifest), sums, security ? JSON.parse(security) : null, standalone ? JSON.parse(standalone) : null);
}
async function fromAssets(folder) {
  const load = name => readFile(path.join(folder, name), "utf8").then(s => s.replace(/^\uFEFF/, ""));
  const manifest = JSON.parse(await load("manifest.json")); const sums = await load("SHA256SUMS.txt");
  const names = sums.trim().split(/\r?\n/).map(line => line.slice(66));
  const release = { tag_name: `v${manifest.version}`, assets: names.map(name => ({ name, browser_download_url: `https://github.com/${repo}/releases/download/v${manifest.version}/${name}` })) };
  let security = null; try { security = JSON.parse(await load("launcher-security.json")); } catch (error) { if (error.code !== "ENOENT") throw error; }
  let standalone = null; try { standalone = JSON.parse(await load("launcher-standalone-security.json")); } catch (error) { if (error.code !== "ENOENT") throw error; }
  return { ...makeReleaseData(release, manifest, sums, security, standalone), preview: true };
}
export function brandDownloads(data) {
  const routes = {};
  if (!data.available) return { data, routes };
  const branded = { ...data };
  for (const key of ["launcherUrl", "checksumsUrl"]) {
    const upstream = upstreamAssetUrl(data[key]);
    if (!upstream) throw new Error("Untrusted download route.");
    const route = new URL(upstream).pathname.replace(`/${repo}/releases/download/`, "/downloads/");
    routes[route] = upstream;
    branded[key] = `https://nordicconquest.uk${route}`;
  }
  return { data: branded, routes };
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const data = process.argv[2] === "--from-assets" ? await fromAssets(process.argv[3]) : await liveData();
  const destination = (process.argv[2] === "--output" ? process.argv[3] : process.argv[4]) ?? fileURLToPath(new URL("./dist/release-data.json", import.meta.url));
  const branded = brandDownloads(data);
  await writeFile(destination, JSON.stringify(branded.data, null, 2) + "\n");
  await writeFile(fileURLToPath(new URL("./download-map.json", import.meta.url)), JSON.stringify(branded.routes, null, 2) + "\n");
  console.log("Release download metadata generated; no credentials or private paths written.");
}
