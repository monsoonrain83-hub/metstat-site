# Climate-atlas locale overlay

The live Atlas is currently part of the shared host shell, not built from a
tracked index in this repository. This narrow overlay fixes the Atlas greeting,
common settings, colorbar labels and province display through FA/EN switching.
It keeps underlying Persian station/province keys, filter selections, input
values, handlers, CSS, climate data and PNG rendering unchanged. It doesn't
attempt to translate manually supplied station data or existing chart images.

The source is `web/assets/metstat-atlas-locale.js`. To build an offline candidate
from a separately captured current shell:

```sh
python scripts/package-atlas-locale.py current-index.html candidate-atlas
```

The builder requires the existing intact SRI-enabled engine tag. It adds a
single new SRI-enabled script reference, produces an exact rollback copy and
emits hashes. It performs no host or network operations. Before an authorized
release, upload the new immutable asset first; run the site's app smoke checks
and ensure the live index still has the captured baseline hash. Retain the
backup privately; do not publish the rollback file or the receipt.

Test: open `tests/atlas-locale-fixture.html` in Chromium, or run headless with
`--dump-dom` and look for `ATLAS_LOCALE_PASS`. The fixture tests English and
Persian, state, scope, and controls that were added after the script loaded.
