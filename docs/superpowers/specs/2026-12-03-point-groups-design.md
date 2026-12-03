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
  regroups. At the last zoom (19) nothing is grouped.
- A group of 2 or more is a circle with the rank colour and size of its own count and the number. A single
  point is the dark dot.
- Clicking a group zooms to its points, at least one zoom further, so it splits. Enter or Space does the
  same. The tooltip names the place (or places) and the count.
- Place circles and group circles share the overlap nudge.

## Copy

- Legend note explains that the colour and number count the points inside a circle: by aimag or district
  from afar, and nearby points when zoomed in.
- README feature bullet updated.
