# Nordic Conquest

A multiplayer castle-conquest mod for Mount & Blade II: Bannerlord. Gather resources, craft equipment, supply your castle and conquer enemy strongholds.

This repository distributes built player releases. Development source, server data and credentials do not belong here.

## Downloads

Open the [Releases page](https://github.com/Jrd458/NordicConquest-Release/releases) and download the Nordic Conquest launcher ZIP from a published release. Extract it into a writable folder and open `NordicConquest.Launcher.exe`. If no releases are listed, player downloads are not available yet.

The launcher finds Bannerlord, downloads the matching mod, checks its files and installs it into `Modules/NordicConquest`. Select Multiplayer in Bannerlord and enable `Native → Multiplayer → NordicConquest`. Use the server details supplied by your event host.

Current game target: **Bannerlord 1.5.7**; the launcher also checks the exact engine build used to compile each release. Follow the requirements of the release you download.

Downloads use `Temp` beside the launcher, and logs stay in `Logs`. No personal account or telemetry is required. Retain any backups when asking the event administrator for support. A previous manually installed NordicConquest folder must be moved outside Modules before the first launcher-managed install.

Each release includes the mod ZIP, `manifest.json` and `SHA256SUMS.txt`. Verify checksums against the published assets. Older release versions remain available for event compatibility.

## For maintainers

Prepare releases in the development repository with `Prepare-Release.ps1`. The local `release-assets` folder is ignored by Git; upload its reviewed versioned files to GitHub Releases, never commit packaged ZIPs to source history. Preview folders contain uncommitted development builds and must not be published as stable releases. Nothing is published automatically by the preparation script.
