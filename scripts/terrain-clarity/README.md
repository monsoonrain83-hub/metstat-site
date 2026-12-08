# Iran terrain display clarity

Rendering-only change for ECMWF AIFS, NOAA AIGFS, and JMA GSM. Builds from a verified copy of the previously deployed viewer (`index.html`) and its referenced terrain JS (`terrain.js`). Run `python build.py` in a fresh staging directory with these two immutable inputs and the files in this folder. It generates a separate HTML candidate and a content-addressed JavaScript asset with a matching SRI entry. No data, permissions, or deployments are changed by the builder.

The renderer selects colors among existing classified pixels and restricts color blending to class edges. Dry and absent source pixels are not made wet; data source, grid, DEM and numeric readout do not change. Source dimensions and bounded memory checks protect mobile export; the prior renderer is retained as fallback. To reproduce logic checks: `node unit.cjs`. Browser validation of the action behind Save PNG compared +120 h Fars on desktop and Pixel 7 profiles with unchanged legend/intensity readout, identical PNG geometry, and pixel-identical legacy ICON.

Deploy the new immutable JavaScript before the digest-pinned HTML, retaining the previous HTML and JS for rollback. If the active source changed, rebase/test rather than replacing newer registry contents.
