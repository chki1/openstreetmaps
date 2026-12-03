# Fictional Points Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fictional points on `/map`, with one count bubble per place when zoomed out, individual points when zoomed in, and a 6-step yellow → purple rank colour.

**Architecture:** A seeded generator in `lib/geo` produces places (13 aimags, the capital, 6 districts) and points. A Leaflet layer module, following the pattern of `adminLayers.ts`, decides per zoom whether each place shows as a bubble or as points. It pushes overlapping bubbles apart and tells the admin layer which centre pins to hide. The side panel gets a layer switch and a legend.

**Tech Stack:** Next.js 16.4 (client components only), React 19.3, Leaflet 1.9.4, TypeScript, Tailwind 4 + plain CSS. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-03-fictional-points-design.md`

## Global Constraints

- Rank steps, fixed: 1–9, 10–19, 20–39, 40–59, 60–99, 100+ → `#fcce25 #f89540 #e16462 #b52f8c #7e03a8 #41049d`. Count text is `#1d1d1f` on steps 0–1 and `#ffffff` on steps 2–5. Colours are the same in light and dark mode.
- Never use `Math.random`. Seed: `FICTIONAL_SEED = 20261203` (mulberry32).
- UI copy is Mongolian, sentence case. The data is marked fictional in the legend, in tooltips and on the place card.
- The user commits: no `git commit` steps. Never add AI attribution. Commands go in the claude.ai doc "Saving your work to GitHub".
- No dev server or screenshots (user preference). Verify with `npx tsc --noEmit`, `npm run lint`, `npm run build` and the generator check script.
- No new floating map controls (a controls-layout proposal is pending with the user).

## Review Focus

1. Points layer switched off while bubbles are showing → every hidden centre pin returns. `setVisible(false)` must call `onCentersCovered(new Set())`.
2. Centres layer switched off and back on while bubbles cover pins → covered pins stay hidden and none are duplicated. `setCoveredCenters` and `setCentersVisible` must compose.
3. Clicking a bubble or a point → no selection pin is dropped underneath. Markers must not bubble to the map `click`.
4. StrictMode double mount → no leftover markers or `zoomend`/`moveend` listeners. `remove()` unhooks everything.
5. Mobile sheet at half or full when a bubble is clicked → target points land in the visible part of the map (sheet occlusion is passed to `flyToVisible`).

None of these has a UI test harness. Each is checked by reading the code in the final review.

---

### Task 1: Fictional data and rank steps

**Files:**
- Create: `lib/geo/point-ranks.ts`
- Create: `lib/geo/fictional-points.ts`
- Test (throwaway, scratchpad): `check-fictional.cjs`. Compile with `npx tsc lib/geo/fictional-points.ts --outDir <scratch>/out --module commonjs --target es2020 --skipLibCheck`.

**Interfaces:**
- Produces (`lib/geo/point-ranks.ts`):
  - `type RankStep = { min: number; max: number | null; color: string; ink: string; label: string }`. `label` is `"1–9"` … `"100+"`.
  - `RANK_STEPS: readonly RankStep[]` (6 entries)
  - `rankIndex(count: number): number`, returning 0..5
- Produces (`lib/geo/fictional-points.ts`):
  - `type FictionalPlaceKind = "aimag" | "capital" | "district"`
  - `type FictionalPlace = { id: string; name: string; kind: FictionalPlaceKind; parentId: string | null; anchor: LatLng; count: number; bounds: { south: number; west: number; north: number; east: number } }`
    - `id` is the `AIMAG_CENTERS` id, `"ulaanbaatar"`, or the `UB_DISTRICTS` id.
    - `name` examples: "Архангай аймаг", "Нийслэл", "Баянгол дүүрэг".
    - `anchor` is the centre pin for aimags and the capital, and the label point for districts.
  - `type FictionalPoint = { id: string; name: string; placeId: string; lat: number; lng: number }`. Name is `Жишээ цэг ${n}`.
  - `generateFictionalPoints(seed: number): { places: FictionalPlace[]; points: FictionalPoint[] }`
  - `FICTIONAL_SEED`, `FICTIONAL_PLACES`, `FICTIONAL_POINTS` (the generated result for the seed)

- [ ] **Step 1: Write the check script** (`check-fictional.cjs`, scratchpad). It asserts:
  - `generateFictionalPoints(FICTIONAL_SEED)` deep-equals a second call.
  - Places: 13 `aimag`, 1 `capital`, 6 `district`.
  - Capital `count` equals the sum of its districts' counts, and is ≥ 100.
  - `new Set(places.map(p => rankIndex(p.count))).size === 6`.
  - Every point satisfies `isInMongolia(lat, lng, 0)`.
  - Every district point is inside its district `ring` (ray casting).
  - No aimag point is inside any UB district ring.
  - Each aimag point's nearest `AIMAG_CENTERS` entry is its own aimag.
  - Every place's `count` equals its number of points.
  - `rankIndex`: 1→0, 9→0, 10→1, 39→2, 40→3, 99→4, 100→5.
- [ ] **Step 2: Run it.** Expected: the compile fails because the module is missing.
- [ ] **Step 3: Implement `point-ranks.ts`** with the Global Constraints values.
- [ ] **Step 4: Implement `fictional-points.ts`.**
  - Use mulberry32 and a Fisher–Yates shuffle to pick 13 of the 21 non-capital aimags and 6 of the 9 districts.
  - Aimag rank plan, shuffled: `[0,0,1,1,1,2,2,2,3,3,4,4,5]`.
  - District rank plan `[0,1,1,2,2,3]`, assigned by district area ascending, so Bayangol (25 km²) gets a low step.
  - Count = a random integer inside the step range. Step 0 uses 3–9 and step 5 uses 100–130.
  - Aimag radius is 70 km by default, with overrides: `orkhon` 12, `darkhan-uul` 22, `govisumber` 28. Use distance `R·u^0.7` at a random angle, with km→degree conversion by cos(lat).
  - Rejection rules are the ones in Step 1. Cap attempts at 500 per point and skip a point that runs out.
  - District points come from bbox rejection sampling inside the ring.
  - The capital is added after its districts, with `count` = their sum and `bounds` = their union.
- [ ] **Step 5: Run the check.** Expected: all assertions pass. Print per-place counts for the record.

### Task 2: Map layer, admin pin hiding and marker CSS

**Files:**
- Create: `components/map/pointsLayer.ts`
- Modify: `components/map/adminLayers.ts`. Add `setCoveredCenters` and keep a `Map<id, L.Marker>`.
- Modify: `components/map/OsmMap.tsx`. Add handlers, a create effect, a visibility effect and focus/fly logic.
- Modify: `components/map/types.ts`. Add `points: boolean` to `AdminLayerState`.
- Modify: `components/map/leaflet-theme.css`. Add bubble, point, tooltip and satellite styles.

**Interfaces:**
- Consumes: Task 1 exports.
- Produces:
  - `type FocusTarget = { bounds: L.LatLngBounds; minZoom: number }`
  - `type PointsLayer = { setVisible(visible: boolean): void; remove(): void }`
  - `addPointsLayer(map: L.Map, on: { pointClick(point: FictionalPoint, place: FictionalPlace): void; placeClick(target: FocusTarget): void; centersCovered(ids: ReadonlySet<string>): void }): PointsLayer`
  - `AdminLayers.setCoveredCenters(ids: ReadonlySet<string>): void`

- [ ] **Step 1: Implement `pointsLayer.ts`.**
  - Constants: `AIMAG_POINTS_MIN_ZOOM = 8`, `CAPITAL_SPLIT_ZOOM = 10`, `DISTRICT_POINTS_MIN_ZOOM = 12`, bubble diameters by step `[30, 33, 36, 40, 44, 48]`, `BUBBLE_GAP = 4` px.
  - On `zoomend`/`moveend`, while visible: compute the bubbles (all places in bubble mode) and the points (places in point mode, inside `map.getBounds().pad(0.3)`). Diff against the rendered `Map<key, L.Marker>` by key (`b:<placeId>`, `p:<pointId>`).
  - Bubbles: `L.divIcon` with class `osm-rank osm-rank--<i>`, keyboard-focusable, `title`/`alt` = `${name}: ${count} жишээ цэг`, `zIndexOffset` `100 + i`.
    - District bubbles are anchored so their bottom sits 10 px above the label point.
  - Points: a 28 px divIcon hit box around a 12 px dot (`osm-fpoint osm-fpoint--<i>`), with `keyboard: false`.
  - Tooltips reuse the class `osm-center-tip`.
  - Nudge runs once per zoom over all bubbles, in pixel space via `map.project(anchor, z)`:

    ```
    repeat 40×: for each pair (a, b): min = ra + rb + BUBBLE_GAP; d = |pb − pa|;
      if d < min: dir = d > 0.01 ? (pb − pa)/d : (1, 0); push = (min − d)/2;
      pa −= dir·push; pb += dir·push
    ```

    then `map.unproject`.
  - Call `centersCovered` with the aimag ids in bubble mode, plus `"ulaanbaatar"` while the capital is a bubble. Only call it when the set changes.
  - `setVisible(false)` removes everything and reports an empty set. `remove()` also calls `map.off`.
- [ ] **Step 2: Add `setCoveredCenters` to `adminLayers.ts`.** Covered markers are removed from the `centers` group, and uncovered ones are added back if missing.
- [ ] **Step 3: Wire up `OsmMap.tsx`.**
  - Default `adminLayers` to `{ centers: true, districts: true, points: true }`.
  - Add `handlers.current.fictionalPointClick` → `selectPoint({ lat, lng, title: point.name, subtitle: `${place.name}, жишээ өгөгдөл` }, "click")`.
  - Add `placeFocus` → zoom = `max(minZoom, getBoundsZoom(bounds, false, [64, 64 + occlusion]))`, capped at 16, then `flyToVisible(m, bounds.getCenter(), zoom, occlusion)`.
  - Add `centersCovered` → `adminLayersRef.current?.setCoveredCenters(ids)`.
  - Create the layer in an effect declared after the admin effect, and add a visibility effect on `adminLayers.points`.
- [ ] **Step 4: CSS in `leaflet-theme.css`.**
  - Per-step `--rank-fill` and `--rank-ink` custom properties.
  - Bubble: fill, a 2 px `var(--surface)` ring, a 1 px outer hairline `rgb(0 0 0 / .35)`, a soft halo in the step colour, and bold tabular count text.
  - Hover/focus scales to 1.08, except under `prefers-reduced-motion`. Focus ring is `var(--accent)`.
  - Point dot: the same ring and hairline.
  - Satellite: the ring becomes `#ffffff`.
- [ ] **Step 5: Run `npx tsc --noEmit` and `npm run lint`.** Expected: no errors.

### Task 3: Panel switch, legend, hint copy, README

**Files:**
- Modify: `components/map/MapSidePanel.tsx`. Add a third `ADMIN_LAYERS` row, a `PointsLegend` under the layer list when `points` is on, and hint copy.
- Modify: `components/ui/icons.tsx`. Add `IconScatter` (three small circles).
- Modify: `components/map/osm-map.css`. Add `.osm-legend` styles.
- Modify: `MAP-README.md`. Add a features bullet and the new files to the file list, in Mongolian.

**Interfaces:**
- Consumes: `RANK_STEPS`, `FICTIONAL_POINTS`, `AdminLayerState.points`.

- [ ] **Step 1: Add the layer row.** Label "Жишээ цэгүүд", count `FICTIONAL_POINTS.length`, icon `IconScatter`.
- [ ] **Step 2: Build `PointsLegend`.**
  - Heading "Цэгийн тоо".
  - Six swatches in the step colours, each with its `label` in the ink token beneath.
  - Note: "Тойргийн өнгө нь аймаг, дүүргийн нийт цэгийн тоог заана. Өгөгдөл зохиомол."
- [ ] **Step 3: Add the hint sentence** "Өнгөт тойрог дээр дарвал тухайн газар руу ойртоно." It shows only while points are on.
- [ ] **Step 4: Update `MAP-README.md`.**
- [ ] **Step 5: Run `npx tsc --noEmit`, `npm run lint` and `npm run build`.** Expected: all succeed. Rerun the Task 1 check.
- [ ] **Step 6: Add the git commands** for the user to the claude.ai doc "Saving your work to GitHub".
