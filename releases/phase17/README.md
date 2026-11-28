# Phase 17 — runtime lazy data

Reconstruct using `python releases/phase17/build.py PHASE16_ROOT NEW_OUTPUT_DIRECTORY` from the exact phase 16 release (index SHA-256 4451e3d41bc03d5d8246897879eaf801b27e34af01cc701b1f5478200ef1a81c, core SHA-256 8b940996c6312114730921728370e90fa083d2ced104f8acd5e32c4278c78dc1). The output directory must not exist. Source only, not a live installation script. No private or provider-derived data, fonts or secrets committed. The host ZIP additionally carries the seven unchanged phase 14C2 administrative/API files for cumulative installation.

Expected output SHA-256:
- index.html: a281c5a6d32420e9a437e06c6978f5e73c817f47ad78006319bc1730d8ee2001
- assets/ms_r5_perf_core_5a08acd424df5168.js: 5a08acd424df51685474398de60eceef57d00407696b43533ddbe9ce24e126cf
- assets/ms17_terrain_71e506801288ddc0.bin: 71e506801288ddc08a587ed13c91f0b82741b9a9a4375b327a2df26cfb8ad540
- assets/ms17_wm_mask_f80fe03614816996.bin: f80fe0361481699628ac743c2b9fdd1f578b6e3f4a154fef4d3a500af47aff29

34 isolated Node assertions and 10 JavaScript syntax checks passed; four intercepted Chromium startup runs matched and requested neither binary. Full real browser navigation is blocked in the test environment; live HTTPS, MIME, full scientific workflow and timing are not verified. Raw core 4,956,819 → 4,796,504 bytes; gzip 1,893,616 → 1,768,632 bytes. Two lazy compressed payloads total 121,728 bytes; the decoded arrays are byte identical to the baseline. A required-data retrieval failure now stops the affected analysis rather than silently removing the terrain or mask. Production deploy remains disabled until historical host changes are reconciled. Upload both binary assets and the new core before index; retain previous core and back up actual host files outside the web root.
