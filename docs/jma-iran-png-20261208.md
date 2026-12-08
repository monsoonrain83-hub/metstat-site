# JMA Iran PNG export release, 2026-12-08

The public MetStat weather-models route now displays a neutral map layer
while an exact JMA Iran raster is loading, instead of flashing the native
half-degree cells. PNG waits for the same validated regional raster and
uses the existing map canvas, legend and vector labels. If the raster is
unavailable or the map changes during the wait, no coarse PNG is saved.
Other models, native point values, the world overview and GIF export are
unchanged by the JMA-specific display/save behavior.

Deployed script: `ms_world_iran_terrain_export_933eb5452aad484d.js`.

SHA-256: `933eb5452aad484d969a1b05359f8cb75e67114d95ac8cf3788584c91a956bb6`.

Visual QA: Fars JMA December 8 00Z cumulative precipitation +264h.
A stale-version regression produced a PNG with no off-screen terrain draw.
Mobile and desktop regressions with a held terrain request verified the
neutral loading view, no early coarse download, and a terrain draw in the
downloaded PNG. The production route was then opened with the same run and
extent; the PNG was downloaded and decoded at 1272 × 1733.

This branch mirrors the displayed source. It is not a deployment workflow.
The existing 149 regional rasters, model files, and catalog were not changed.
