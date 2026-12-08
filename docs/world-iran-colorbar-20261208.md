# World model colorbar parity within Iran, 2026-12-08

Production index SHA-256: `5cfb593ead32b1dec760d4fba2156a81fc557e4cb2612c7af98ada65d6c7ddcc`.
Parent public index SHA-256: `b2e70a57ba9c41dec4563f93ec54cf6c2eda6d15e05c871f3ffe61dcd1157520`.

The world contour, screen-antialias, and regional terrain paths now use the same selected palette and retain model class thresholds. Regional RGBA decoding uses exact source-color matches and preserves the transparent boundary. Temperature palette choices are available on the four modern world models when the source scale can be validated, and missing or unsupported scales remain protected. Explicit PNG exports share the eligible regional terrain raster. No forecast fields, publishers, point-value source, or catalogue are modified. This branch mirrors the live scripts and does not turn on automatic hosting.

Live QA: JMA Dec 8 00Z Fars, cumulative precipitation +264 h. Both Weather.us total 24h and Exclusive MetStat exported at 1272 × 1733 with differing map pixels and a ready terrain overlay. JMA's temperature menu accepted Windy on the live site. Replay checks also covered ARPEGE, AIGFS, and AIFS; apply, rollback, and drift refusal were tested locally. Temporary installation task removed after completion.
