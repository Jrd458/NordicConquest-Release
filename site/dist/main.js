export function assetUrl(value) {
  try { const url = new URL(value); return url.protocol === "https:" && url.host === "nordicconquest.uk" && !url.username && !url.password && !url.search && !url.hash && /^\/downloads\/v\d+\.\d+\.\d+\/(?:NordicConquestLauncher-(?:Portable-)?v\d+\.\d+\.\d+\.(?:exe|zip)|SHA256SUMS\.txt)$/.test(url.pathname) ? url.href : null; }
  catch { return null; }
}
export function presentRelease(data, document) {
  if (!data?.available || !assetUrl(data.launcherUrl) || !assetUrl(data.checksumsUrl)) return false;
  const text = (id, value) => { document.getElementById(id).textContent = value; };
  text("mod-version", `v${data.modVersion}`); text("launcher-version", `v${data.launcherVersion}`); text("game-version", data.bannerlordVersion);
  const standalone = data.format === "exe";
  const link = document.getElementById("download-link"); link.href = assetUrl(data.launcherUrl); link.textContent = standalone ? "Download launcher EXE" : "Download launcher ZIP";
  document.getElementById("install-launcher").textContent = standalone ? "Download the launcher EXE to a writable folder and open it. No ZIP extraction or separate .NET installation is needed." : "Download the launcher ZIP and extract the whole folder. Open NordicConquest.Launcher.exe.";
  document.getElementById("checksums-link").href = assetUrl(data.checksumsUrl);
  document.getElementById("notes-link").href = "#trust";
  text("release-status", data.preview ? "Local page preview; public deployment has not been verified." : standalone ? "Windows x64. Save the EXE in a writable folder and run it." : "Extract the complete folder, then run NordicConquest.Launcher.exe.");
  text("launcher-hash", `SHA-256: ${data.launcherSha256}`);
  text("signature-status", data.signature === "Valid" ? "Publisher signature: valid in the release build" : data.signature === "Unsigned" ? "Publisher signature: unsigned beta build" : "Publisher signature: not reported for this release");
  text("scan-status", data.defenderScan === "Passed" ? "This release ZIP has a matching report of a passed Defender scan. A scan does not guarantee safety." : "Defender scan: not reported for this release. Check the SHA-256 checksum and scan the extracted folder before running.");
  return true;
}
if (typeof document !== "undefined") {
  fetch(new URL("release-data.json", import.meta.url), { cache: "no-store" }).then(response => { if (!response.ok) throw new Error("metadata unavailable"); return response.json(); })
    .then(data => { if (!presentRelease(data, document)) throw new Error("no release"); }).catch(() => { document.getElementById("release-status").textContent = "Download details are temporarily unavailable. Please try again later."; });
}
