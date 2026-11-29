import test from "node:test";
import assert from "node:assert/strict";
import { makeReleaseData, brandDownloads } from "./write-release-data.mjs";
import { presentRelease, assetUrl } from "./dist/main.js";
const hash = "A".repeat(64);
function fixture() {
  const root = "https://github.com/Jrd458/NordicConquest-Release/releases/download/v0.1.8/";
  return { release: { tag_name: "v0.1.8", assets: ["NordicConquestLauncher-Portable-v0.1.1.zip", "SHA256SUMS.txt"].map(name => ({ name, browser_download_url: root + name })) },
    manifest: { version: "0.1.8", bannerlordVersion: "1.5.7" }, sums: `${hash}  NordicConquestLauncher-Portable-v0.1.1.zip\n` };
}
test("latest release resolves to the exact launcher and mod version", () => { const f = fixture(); const data = makeReleaseData(f.release, f.manifest, f.sums); assert.equal(data.launcherVersion, "0.1.1"); assert.equal(data.modVersion, "0.1.8"); assert.equal(data.signature, "NotReported"); });
test("missing releases retain a working fallback", () => assert.equal(makeReleaseData(null).available, false));
test("drafts, prereleases and mismatched versions are refused", () => { for (const patch of [{ draft: true }, { prerelease: true }, { tag_name: "v0.1.9" }]) { const f = fixture(); assert.throws(() => makeReleaseData({ ...f.release, ...patch }, f.manifest, f.sums)); } });
test("untrusted and cross-tag URLs cannot become download links", () => { const f = fixture(); f.release.assets[0].browser_download_url = "https://example.invalid/payload.zip"; assert.throws(() => makeReleaseData(f.release, f.manifest, f.sums)); assert.equal(assetUrl("javascript:alert(1)"), null); assert.equal(assetUrl("https://github.com.attacker.invalid/Jrd458/NordicConquest-Release/releases/download/a/b"), null); });
test("duplicate/missing checksums are refused", () => { const f = fixture(); assert.throws(() => makeReleaseData(f.release, f.manifest, f.sums + f.sums)); assert.throws(() => makeReleaseData(f.release, f.manifest, `${hash}  other.zip`)); });
test("signature evidence is bound to this exact ZIP hash", () => { const f = fixture(); const report = { package: "NordicConquestLauncher-Portable-v0.1.1.zip", packageSha256: hash, authenticode: "Valid", defenderScan: "Passed" }; assert.equal(makeReleaseData(f.release, f.manifest, f.sums, report).signature, "Valid"); report.packageSha256 = "B".repeat(64); const data = makeReleaseData(f.release, f.manifest, f.sums, report); assert.equal(data.signature, "NotReported"); assert.equal(data.defenderScan, "NotReported"); });
test("page uses text content and validated links, and survives unavailable metadata", () => { const f = fixture(); const data = brandDownloads(makeReleaseData(f.release, f.manifest, f.sums)).data; const nodes = new Map(); const document = { getElementById: id => { if (!nodes.has(id)) nodes.set(id, {}); return nodes.get(id); } }; assert.equal(presentRelease(data, document), true); assert.equal(nodes.get("mod-version").textContent, "v0.1.8"); assert.match(nodes.get("download-link").href, /NordicConquestLauncher-Portable-v0.1.1.zip$/); assert.equal(presentRelease({ available: false }, document), false); data.modVersion = "<script>bad</script>"; presentRelease(data, document); assert.equal(nodes.get("mod-version").textContent, "v<script>bad</script>"); assert.equal(nodes.get("mod-version").innerHTML, undefined); });
