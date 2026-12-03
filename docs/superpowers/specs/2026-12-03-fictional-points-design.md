# Fictional points on /map, counted per place, ranked yellow → purple

Short design (small change). Date: 2026-12-03.

## Intent

Show fictional (demo) points scattered over a random set of aimags and capital districts on `/map`.
Zoomed out, each place shows one bubble with its point count; zoomed in, the individual points appear.
Colour ranks a place by its count, from yellow (fewest) to purple (most). The data is fake and is
labelled as such everywhere it appears, because this is an information site about real places.

## Goals / non-goals / anti-goals

- Goals: stable fictional data; per-place count bubbles; individual points when zoomed in; 6-step
  yellow → purple rank colour that a place keeps at every zoom; a legend; a layer switch.
- Non-goals: real data, сум (soum) boundaries, a ranked list in the panel, new map controls.
- Anti-goals: data that reshuffles on reload; counts hidden under other markers; fake data that
  reads as real.

## Approaches (user picked B)

- A. Screen-distance clustering (supercluster style). No overlaps, but a bubble's colour changes as
  clusters split, so colour isn't tied to a place.
- **B. One bubble per place (picked).** Colour = the place's total, same at every zoom. Neighbouring
  places overlap at country view; handled by a small screen-space nudge (below).

## Design

- **Data** (`lib/geo/fictional-points.ts`): seeded PRNG (mulberry32, fixed seed) → 13 of 21 aimags and
  6 of 9 capital districts. Counts are assigned per rank step so all 6 steps are used (capital total
  lands in the top step). Aimag points: random within a per-aimag radius of the aimag centre (small
  radius for Orkhon, Darkhan-Uul, Govisumber), kept inside Mongolia, closer to their own centre than
  to any other, and outside the capital's districts. District points: sampled inside the district
  polygon. Names: "Жишээ цэг N".
- **Rank steps** (fixed absolute thresholds): 1–9, 10–19, 20–39, 40–59, 60–99, 100+ →
  `#fcce25 #f89540 #e16462 #b52f8c #7e03a8 #41049d` (plasma; lightness monotone, checked with the
  dataviz validator). Count text: dark ink on the first two steps, white on the rest (APCA). Bubble
  size also grows with the step, so colour isn't the only cue. Same colours in dark mode; marks get a
  surface ring + hairline for edge contrast; white ring on satellite.
- **Zoom behaviour**: aimag → bubble at zoom ≤ 7, points from 8. Capital → one bubble at ≤ 9, district
  bubbles at 10–11 (sitting just above the district name), points from 12. Points take their place's
  colour.
- **Overlaps**: bubbles are pushed apart in screen space per zoom level, so counts stay readable. An
  aimag's centre pin is hidden while that aimag shows as a bubble (the bubble stands in for it) and
  comes back when it splits into points.
- **Interaction**: hover/focus → tooltip (place name, "N жишээ цэг"). Bubble click/Enter → fly to that
  place's points (respects reduced motion and the mobile sheet). Point click → selects it in the side
  panel (existing place card: address, elevation, weather), titled "Жишээ цэг N", subtitled with the
  place and "жишээ өгөгдөл". Bubbles are keyboard-focusable; individual points are not (too many).
- **Panel**: third row in Давхарга, "Жишээ цэгүүд" with total and switch (on by default). Under it, a
  6-swatch legend "Цэгийн тоо" with the ranges, marked as fictional. No new floating map controls.
- **Files**: `lib/geo/fictional-points.ts`, `components/map/pointRanks.ts`,
  `components/map/pointsLayer.ts`; edits to `adminLayers.ts`, `OsmMap.tsx`, `MapSidePanel.tsx`,
  `types.ts`, `leaflet-theme.css`, `osm-map.css`, `MAP-README.md`.

## Left to the builder

Exact bubble pixel sizes, nudge iteration count, tooltip wording details.
