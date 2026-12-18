# Fictional points: split and merge animation on zoom

Short design, 18 Dec 2026. Extends `2026-12-03-point-groups-design.md`.

## What the user asked

- Zooming in: each new child (smaller circle or single dot) starts at its parent circle's position, small
  and faint, and moves out to its own place while growing. The parent fades and shrinks at the same time.
- Zooming out: the reverse. Children move into the parent and fade, then the parent scales in.
- Place circles splitting into points (aimag → points, capital → districts, district → points) behave the same.
- Panning never animates. Reduced motion means no movement, at most a quick fade.
- Keep focus, tooltips, clicks and the overlap nudge working; a new zoom cancels a running animation cleanly.

## Finding the parent (`components/map/pointsLayer.ts`)

- Every frame (one per zoom) now also keeps `owner` (point id → the marker key that shows it at that zoom)
  and `spots` (marker key → nudged position, lift and member points).
- Members: a place circle holds its place's points, the capital holds all its districts' points, a group
  holds its members, a single point holds itself. So the same rule covers every kind of split.
- A marker's partner at the other zoom is the key that owns most of its members there. The grouping is
  greedy, not nested, so after a +2 zoom one child can draw members from two parents; the majority wins.
- Positions come from the old frame, not the markers on screen, so a parent outside the view still works.

## Motion

- Only the inner `.osm-rank__disc` / `.osm-fpoint__dot` is animated, with the Web Animations API, on
  `transform` and `opacity`. Leaflet's own marker transform is never touched.
- New markers are real markers from the first frame, so clicks, tooltips and keyboard work mid-animation
  (the visible disc is a child of the marker, so hits on it reach the marker).
- Removed markers become ghosts: out of `rendered`, `.osm-ghost` (`pointer-events: none`), `aria-hidden`,
  `tabindex="-1"`, tooltip closed. They are removed when their animation finishes.
- `zoomstart`, a new zoom, hiding the layer and `remove()` cancel every running animation and remove every
  ghost at once.
- Skipped (plain show/hide as before) when the zoom did not change (pans, the `moveend` after `zoomend`),
  when it jumped more than 2 levels, or when more than 300 markers change.

| Part | Duration | Delay | Easing | Keyframes |
|---|---|---|---|---|
| Zoom in, children | 300 ms | 0 | `cubic-bezier(0.22, 1, 0.36, 1)` | from parent offset, scale 0.3, opacity 0 |
| Zoom in, parent | 200 ms | 0 | `ease-out` | to scale 0.6, opacity 0 |
| Zoom out, children | 240 ms | 0 | `cubic-bezier(0.4, 0, 0.2, 1)` | to parent offset, scale 0.4, opacity 0 |
| Zoom out, parent | 200 ms | 140 ms | `cubic-bezier(0.22, 1, 0.36, 1)` | from scale 0.6, opacity 0 |
| Reduced motion | 120 ms | 0 | `linear` | new markers: opacity only; old ones go at once |
