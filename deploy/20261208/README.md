# MetStat host release, 2026-12-08
This is a GitHub record of scoped changes verified on the host. It is not a wholesale production sync. The current main branch HTML does not match the prior production editor.
## Station rainfall
Preserve the host baseline station_isohyet_unified_v66.html (SHA-256 347250c72d6aeab3966f62c5e39028d175639327c30e7627dea1d03c5147e610), then add only the following immediately before its closing body tag:
```html
<script defer src="/online/metstat_station_support_20261208.js" integrity="sha256-ctPcuCZGy6g5w3AVLObV6iejPg+HffH8OuG6cusbByY=">
```
Installed HTML SHA-256: 2f3fb8a034216f4ace5839ec7f63724da1fff50488a1d9b546dd7d6977374332.
New JS SHA-256: 72d3dcb82646cba839c370152ce6d5ea27a33e0f877df1fc3ae1ba72eb1b0726.
The production HTML and private station data are intentionally not vendored.
## Video editor
Host-tested entrypoint is captured in deploy/20261208/metstat-media-index.html (SHA-256 9a0795fbf989ee305c2790ddc6a7bee4bad6ace0856c0df73beaf022d2ae0db0). Publish immutable modules first. Apply the entrypoint only to a matching prior, deployed base (SHA-256 3167fbb9d6c8f4c9aa2a3d2e21382f0314c351f09d13d49b30713d32ffccd574) with its existing dependencies intact.
## Verification
Live station map generated from six synthetic Fars observations; an inside and outside coordinate were checked, with WeatherBELL still selected and PNG enabled. Published editor tested with a local photo, WAV, SRT and Persian title; WebM export was created. No model or publisher files were altered by this release.
