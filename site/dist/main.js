const repository = "https://github.com/Jrd458/NordicConquest-Release";
export function assetUrl(value) {
  try { const url = new URL(value); return url.protocol === "https:" && url.hostname === "github.com" && !url.username && !url.password && url.pathname.startsWith("/Jrd458/NordicConquest-Release/releases/download/") ? url.href : null; }
  catch { return null; }
}
export function presentRelease(data, document) {
  if (!data?.available || !assetUrl(data.launcherUrl) || !assetUrl(data.checksumsUrl)) return false;
  const text = (id, value) => { document.getElementById(id).textContent = value; };
  text("mod-version", `v${data.modVersion}`); text("launcher-version", `v${data.launcherVersion}`); text("game-version", data.bannerlordVersion);
  const link = document.getElementById("download-link"); link.href = assetUrl(data.launcherUrl); link.textContent = "Download launcher ZIP";
  document.getElementById("checksums-link").href = assetUrl(data.checksumsUrl);
  document.getElementById("notes-link").href = `${repository}/releases/tag/${encodeURIComponent(data.tag)}`;
  text("release-status", data.preview ? "Local page preview; public deployment has not been verified." : "Extract the complete folder, then run NordicConquest.Launcher.exe.");
  text("signature-status", data.signature === "Valid" ? "Publisher signature: valid in the release build" : data.signature === "Unsigned" ? "Publisher signature: unsigned beta build" : "Publisher signature: not reported for this release");
  text("scan-status", data.defenderScan === "Passed" ? "This release ZIP has a matching report of a passed Defender scan. A scan does not guarantee safety." : "Defender scan: not reported for this release. Check the SHA-256 checksum and scan the extracted folder before running.");
  return true;
}
if (typeof document !== "undefined") {
  fetch(new URL("release-data.json", import.meta.url), { cache: "no-store" }).then(response => { if (!response.ok) throw new Error("metadata unavailable"); return response.json(); })
    .then(data => presentRelease(data, document)).catch(() => { document.getElementById("release-status").textContent = "Live release details are temporarily unavailable. Browse the official downloads above."; });
}
