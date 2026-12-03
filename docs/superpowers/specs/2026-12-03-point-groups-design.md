# Fictional points: nearby points grouped, every place filled

Short design, 3 Dec 2026. Extends `2026-12-03-fictional-points-design.md`.

## What the user asked

- When zoomed in, group points that are close together (same building, same street and so on).
- These groups are coloured by their point count, on the same yellow-to-purple scale, with the number.
- A point on its own stays the plain dark dot.
- Put points in the provinces that have none.

## Approaches

- **A. Fictional streets and buildings in the data.** Groups would come from addresses in the data.
  Not chosen.
- **B. Group points that are close on screen (chosen by the user).** No address data. At each zoom, points
  within a fixed screen distance of each other merge into one circle; zooming in splits it.

## Data (`lib/geo/fictional-points.ts`)

- All 21 aimags and all 9 Ulaanbaatar districts get points. Rank plan for aimags:
  4 × step 0, 4 × step 1, 4 × step 2, 3 × step 3, 3 × step 4, 3 × step 5. Districts, smallest area first:
  0, 1, 1, 2, 2, 3, 3, 4, 4. The capital is still the sum of its districts.
- Same seed and placement rules, so the data is identical on every load.

## Map (`components/map/pointsLayer.ts`)

- Place circles are unchanged: aimag below zoom 8, capital below 10, districts at 10–11.
- Where a place shows its points (aimag from zoom 8, district from 12), points are grouped per zoom with a
  greedy grid clustering on world pixel coordinates: take the next ungrouped point, gather every ungrouped
  point within 40 px, place the group at their average. Computed once per zoom, so panning never
  regroups. From zoom 17 nothing is grouped (see the revision below).
- A group of 2 or more is a circle with the rank colour and size of its own count and the number. A single
  point is the dark dot.
- Clicking a group zooms to its points, at least one zoom further, so it splits. Enter or Space does the
  same. The tooltip names the place (or places) and the count.
- Place circles and group circles share the overlap nudge.

## Revision after researching other map sites (3 Dec 2026)

The user asked to compare with similar sites and fix the points. Sources read: the supercluster README,
the Mapbox GL JS cluster example, the Google `@googlemaps/markerclusterer` README and docs, and the
Leaflet.markercluster source defaults. The PeerJ paper on clustering UX could not be read (HTTP 403).

| | Cluster radius | Last clustered zoom | Click on a cluster |
|---|---|---|---|
| supercluster | 40 px | 16 | (API) `getClusterExpansionZoom` |
| Mapbox GL JS example | 50 px | 14 | ease to the expansion zoom |
| Google MarkerClusterer | 60 px | 16 | fit the cluster bounds |
| Leaflet.markercluster | 80 px | — | zoom to bounds; spiderfy at max zoom |
| This site, before | 40 px | 18 | fit bounds, clamped to +1..+3 |

Changes:

- **Data gathers around settlements.** Uniformly scattered points almost never form groups when zoomed in;
  real data does. Per aimag: 60% around the centre town (σ 1.2 km), 30% around 1–4 villages (σ 0.45 km),
  10% anywhere in the radius. Per district: 85% around 1–4 hotspots (the first is the label point,
  σ 0.6 km), 15% anywhere. Same seed, still deterministic; total is now 1,262.
- **Grouping stops after zoom 16**, like supercluster and Google. From zoom 17 every point is single; with
  this data no two points are within 12 px of each other there, so no spiderfy is needed.
- **Clicking a group goes to its expansion zoom**: the first zoom where its points no longer share one
  group. The grouping is greedy, so the test is "not all in one group", not parent/child.
  `FocusTarget` gained `maxZoom`; groups use min = max = expansion zoom, places keep +2.
- **Number contrast:** step 2 (`#e16462`) now uses dark ink (5.0:1) instead of white (3.4:1).
- **Palette kept.** The dataviz validator flags the ramp as more than one hue and its yellow end as low
  contrast on white. Kept on purpose: the user picked it, and every circle also shows its count as size
  and printed number inside a 2 px ring.

## Copy

- Legend note explains that the colour and number count the points inside a circle: by aimag or district
  from afar, and nearby points when zoomed in.
- README feature bullet updated.
