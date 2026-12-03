import * as L from "leaflet";
import { formatCount } from "../../lib/format";
import {
  FICTIONAL_PLACES,
  FICTIONAL_POINTS,
  type FictionalPlace,
  type FictionalPlaceKind,
  type FictionalPoint,
} from "../../lib/geo/fictional-points";
import { RANK_STEPS, rankIndex } from "../../lib/geo/point-ranks";
import { activateOnKey } from "./mapSetup";

// Зохиомол (жишээ) цэгүүдийн давхарга. Холоос харахад газар бүр нэг тоотой тойрог. Ойртуулахад тухайн
// газрын цэгүүд гарах ба дэлгэц дээр ойрхон байгаа цэгүүд нэг тойрог болж нэгдэнэ. Тойрог бүрийн өнгө,
// хэмжээ нь доторх цэгийн тоогоор тогтоно; ганц цэг бүгд ижил бараан тэмдэгтэй.

/** Үүнээс ойртуулахад аймгийн тойрог цэгүүдэд задарна. */
const AIMAG_POINTS_MIN_ZOOM = 8;
/** Үүнээс ойртуулахад нийслэлийн тойрог дүүргүүдийн тойрогт задарна. */
const CAPITAL_SPLIT_ZOOM = 10;
/** Үүнээс ойртуулахад дүүргийн тойрог цэгүүдэд задарна. */
const DISTRICT_POINTS_MIN_ZOOM = 12;
/**
 * Үүнээс ойртуулахад цэгүүдийг бүлэглэхгүй, бүгд тус тусдаа. Түгээмэл сангууд ч 16-р түвшин хүртэл
 * бүлэглэдэг (supercluster, Google MarkerClusterer: maxZoom 16); 17-оос цэгүүд бие биеэ халхлахаа больдог.
 */
const UNGROUPED_ZOOM = 17;
/** Газрын тойрог дээр дарахад FOCUS_MIN_ZOOM-оос хамгийн ихдээ хэдэн түвшин ойртох. */
const PLACE_FOCUS_RANGE = 2;
/** Дэлгэц дээр үүнээс ойр (px) байгаа цэгүүд нэг бүлэг болно. */
const GROUP_RADIUS = 40;

/** Тойргийн диаметр (px) шат бүрээр, хүрээ ба нарийн шугамыг оруулаад. Өнгөөс гадна хэмжээ ч ялгана. */
const BUBBLE_SIZES = [30, 33, 36, 40, 44, 48] as const;
/** Зэргэлдээ тойргуудын хоорондох хамгийн бага зай (px). */
const BUBBLE_GAP = 4;
const NUDGE_ROUNDS = 40;
/** Түлхэлтийн торын нүдний хэмжээ: хамгийн том хоёр тойрог давхцаж болох зай. */
const NUDGE_CELL = Math.max(...BUBBLE_SIZES) + BUBBLE_GAP;
/** Дүүргийн тойргийн доод ирмэг дүүргийн нэрээс дээш ийм зайтай (px) байна. */
const DISTRICT_LIFT = 10;

/** Цэгийн дарах талбай (px); харагдах цэг нь 12 px. */
const POINT_HIT = 28;
/** Ойроос харах үеийн цэгийн тэмдэг: бүх цэгт нэг (газрын цэгийн тооноос үл хамаарна). */
const POINT_ICON = L.divIcon({
  className: "osm-fpoint",
  html: '<span class="osm-fpoint__dot"></span>',
  iconSize: [POINT_HIT, POINT_HIT],
  iconAnchor: [POINT_HIT / 2, POINT_HIT / 2],
  tooltipAnchor: [0, -8],
});
/** Цэгүүдийг дэлгэцээс бага зэрэг илүү хүрээнд зурна (чирэхэд ирмэг хоосон харагдахгүй). */
const VIEW_PAD = 0.3;

/** Газрын тойрог дээр дарахад очих хамгийн бага томруулалт: тухайн газрын цэгүүд (нийслэлд дүүргүүд) харагдана. */
const FOCUS_MIN_ZOOM: Readonly<Record<FictionalPlaceKind, number>> = {
  aimag: AIMAG_POINTS_MIN_ZOOM,
  capital: CAPITAL_SPLIT_ZOOM,
  district: DISTRICT_POINTS_MIN_ZOOM,
};

/** Тойрог дээр дарахад очих хэсэг: bounds-ийг багтаах томруулалтыг minZoom..maxZoom-д хязгаарлана. */
export type FocusTarget = { bounds: L.LatLngBounds; minZoom: number; maxZoom: number };

export type PointsLayer = {
  setVisible(visible: boolean): void;
  remove(): void;
};

type PointsLayerEvents = {
  pointClick(point: FictionalPoint, place: FictionalPlace): void;
  /** Газрын эсвэл ойрхон цэгүүдийн тойрог дээр дарахад: тэр хэсэг рүү ойртоно. */
  circleClick(target: FocusTarget): void;
};

/** Тоотой тойрог: газар (аймаг, нийслэл, дүүрэг) эсвэл дэлгэц дээр ойрхон цэгүүдийн бүлэг. */
type Circle = {
  key: string;
  name: string;
  anchor: L.LatLng;
  count: number;
  /** Тойргийн төв нь anchor-оос хэдэн px дээр байх (дүүргийн нэрийг халхлахгүй). */
  lift: number;
  /** Дарах үед л тооцно (бүлгийн задрах түвшинг олоход бусад томруулалтын бүлэглэлт хэрэгтэй). */
  focus: () => FocusTarget;
};

type PointGroup = { members: FictionalPoint[]; at: L.LatLng };

/** Нэг томруулалтын бүлэглэлт: бүлгүүд ба цэг бүр аль бүлэгт (индекс) орсон. */
type Grouping = { groups: PointGroup[]; groupOf: Map<string, number> };

/** Нэг томруулалтын зураглал: тойргууд (түлхсэн байрлалтай) ба ганц цэгүүд. */
type Frame = { circles: Circle[]; positions: Map<string, L.LatLng>; singles: FictionalPoint[] };

type Disc = { x: number; y: number; r: number };

function isBubble(place: FictionalPlace, zoom: number): boolean {
  if (place.kind === "aimag") return zoom < AIMAG_POINTS_MIN_ZOOM;
  if (place.kind === "capital") return zoom < CAPITAL_SPLIT_ZOOM;
  return zoom >= CAPITAL_SPLIT_ZOOM && zoom < DISTRICT_POINTS_MIN_ZOOM;
}

/** Нийслэл өөрийн цэггүй: түүний цэгүүд нь дүүргүүдийнх. */
function showsPoints(place: FictionalPlace, zoom: number): boolean {
  if (place.kind === "aimag") return zoom >= AIMAG_POINTS_MIN_ZOOM;
  if (place.kind === "district") return zoom >= DISTRICT_POINTS_MIN_ZOOM;
  return false;
}

function circleSize(count: number): number {
  return BUBBLE_SIZES[rankIndex(count)];
}

/** Өнгийг RANK_STEPS-ээс шууд авна (тайлбарын хүснэгттэй нэг эх сурвалж). */
function rankStyle(step: number): string {
  const { color, ink } = RANK_STEPS[step];
  return `--rank-fill:${color};--rank-ink:${ink}`;
}

function gridKey(x: number, y: number, cell: number): string {
  return `${Math.floor(x / cell)},${Math.floor(y / cell)}`;
}

/** 3×3 хөрш нүдний бүх индексийг буцаана. */
function* neighbours(grid: Map<string, number[]>, x: number, y: number, cell: number): Generator<number> {
  const cx = Math.floor(x / cell);
  const cy = Math.floor(y / cell);
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      for (const i of grid.get(`${cx + dx},${cy + dy}`) ?? []) yield i;
    }
  }
}

function buildGrid(items: readonly { x: number; y: number }[], cell: number): Map<string, number[]> {
  const grid = new Map<string, number[]>();
  items.forEach((item, i) => {
    const key = gridKey(item.x, item.y, cell);
    const list = grid.get(key);
    if (list) list.push(i);
    else grid.set(key, [i]);
  });
  return grid;
}

/**
 * Давхцсан дугуйнуудыг дэлгэцийн px-ээр бие биеэсээ түлхэж холдуулна (байрыг шууд өөрчилнө).
 * Зөвхөн хөрш нүднийхийг шалгах тул хэдэн зуун тойрогтой ч хурдан.
 */
function spreadDiscs(discs: Disc[]): void {
  for (let round = 0; round < NUDGE_ROUNDS; round++) {
    const grid = buildGrid(discs, NUDGE_CELL);
    let moved = false;
    discs.forEach((a, i) => {
      for (const j of neighbours(grid, a.x, a.y, NUDGE_CELL)) {
        if (j <= i) continue;
        const b = discs[j];
        const min = a.r + b.r + BUBBLE_GAP;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d >= min) continue;
        const ux = d > 0.01 ? dx / d : 1;
        const uy = d > 0.01 ? dy / d : 0;
        const push = (min - d) / 2;
        a.x -= ux * push;
        a.y -= uy * push;
        b.x += ux * push;
        b.y += uy * push;
        moved = true;
      }
    });
    if (!moved) break;
  }
}

function placeTarget(place: FictionalPlace): FocusTarget {
  const b = place.bounds;
  const minZoom = FOCUS_MIN_ZOOM[place.kind];
  return { bounds: L.latLngBounds([b.south, b.west], [b.north, b.east]), minZoom, maxZoom: minZoom + PLACE_FOCUS_RANGE };
}

/**
 * Газрын зураг дээр зохиомол цэгүүдийн давхаргыг нэмнэ. Анх нуугдсан байна; setVisible(true)-ээр харуулна.
 * Тойрог, цэг дээр дарах нь газрын зургийн click (цэг сонгох) руу дамжихгүй (marker-ын
 * bubblingMouseEvents анхдагчаар false).
 */
export function addPointsLayer(map: L.Map, on: PointsLayerEvents): PointsLayer {
  const placeById = new Map(FICTIONAL_PLACES.map((place) => [place.id, place]));
  const pointsByPlace = new Map<string, FictionalPoint[]>();
  for (const p of FICTIONAL_POINTS) {
    const list = pointsByPlace.get(p.placeId);
    if (list) list.push(p);
    else pointsByPlace.set(p.placeId, [p]);
  }

  const group = L.layerGroup().addTo(map);
  /** Зурагдсан marker-ууд: "b:<placeId>" (газар), "g:<zoom>:<pointId>" (цэгийн бүлэг), "p:<pointId>" (цэг). */
  const rendered = new Map<string, L.Marker>();
  /** Томруулалт бүрийн бүлэглэлт ба зураглал. Зөвхөн томруулалтаас хамаарна: чирэхэд өөрчлөгдөхгүй. */
  const groupings = new Map<number, Grouping>();
  const frames = new Map<number, Frame>();
  let visible = false;

  function placeCircle(place: FictionalPlace): Circle {
    const size = circleSize(place.count);
    return {
      key: `b:${place.id}`,
      name: place.name,
      anchor: L.latLng(place.anchor.lat, place.anchor.lng),
      count: place.count,
      lift: place.kind === "district" ? DISTRICT_LIFT + size / 2 : 0,
      focus: () => placeTarget(place),
    };
  }

  function groupCircle(points: FictionalPoint[], at: L.LatLng, zoom: number): Circle {
    const names = [...new Set(points.map((p) => placeById.get(p.placeId)?.name ?? ""))].filter(Boolean);
    return {
      key: `g:${zoom}:${points[0].id}`,
      name: names.join(", "),
      anchor: at,
      count: points.length,
      lift: 0,
      // Бүлэг яг задрах түвшинд очно (supercluster-ийн getClusterExpansionZoom шиг): дутуу ч, хэт ч ойртохгүй.
      focus: () => {
        const z = expansionZoom(points, zoom);
        return { bounds: L.latLngBounds(points.map((p) => [p.lat, p.lng])), minZoom: z, maxZoom: z };
      },
    };
  }

  /**
   * Цэгүүдийг дэлгэцийн px-ээр бүлэглэнэ (дэлхийн px координат, тухайн томруулалтад): бүлэглээгүй дараагийн
   * цэгийг аваад, түүнээс GROUP_RADIUS дотор байгаа бүлэглээгүй бүх цэгийг нэгтгэж, дунджид нь тавина.
   */
  function groupingAt(zoom: number): Grouping {
    const cached = groupings.get(zoom);
    if (cached) return cached;

    const points: FictionalPoint[] = [];
    for (const place of FICTIONAL_PLACES) {
      if (showsPoints(place, zoom)) points.push(...(pointsByPlace.get(place.id) ?? []));
    }
    const groups: PointGroup[] = [];
    if (zoom >= UNGROUPED_ZOOM) {
      for (const p of points) groups.push({ members: [p], at: L.latLng(p.lat, p.lng) });
    } else {
      const xy = points.map((p) => map.project([p.lat, p.lng], zoom));
      const grid = buildGrid(xy, GROUP_RADIUS);
      const taken = new Uint8Array(points.length);
      points.forEach((seed, i) => {
        if (taken[i]) return;
        taken[i] = 1;
        const idx = [i];
        for (const j of neighbours(grid, xy[i].x, xy[i].y, GROUP_RADIUS)) {
          if (taken[j] || xy[i].distanceTo(xy[j]) > GROUP_RADIUS) continue;
          taken[j] = 1;
          idx.push(j);
        }
        if (idx.length === 1) {
          groups.push({ members: [seed], at: L.latLng(seed.lat, seed.lng) });
          return;
        }
        const sum = idx.reduce((acc, k) => acc.add(xy[k]), L.point(0, 0));
        groups.push({ members: idx.map((k) => points[k]), at: map.unproject(sum.divideBy(idx.length), zoom) });
      });
    }

    const groupOf = new Map<string, number>();
    groups.forEach((g, gi) => g.members.forEach((p) => groupOf.set(p.id, gi)));
    const grouping = { groups, groupOf };
    groupings.set(zoom, grouping);
    return grouping;
  }

  /**
   * Бүлгийн цэгүүд хэд хэдэн бүлэг/цэг болж задрах хамгийн бага томруулалт. Бүлэглэлт шатлалгүй (шунахай)
   * тул "бүгд нэг бүлэгт үлдсэн эсэх"-ийг шалгана.
   */
  function expansionZoom(members: readonly FictionalPoint[], zoom: number): number {
    for (let z = zoom + 1; z < UNGROUPED_ZOOM; z++) {
      const { groupOf } = groupingAt(z);
      const first = groupOf.get(members[0].id);
      if (members.some((p) => groupOf.get(p.id) !== first)) return z;
    }
    return UNGROUPED_ZOOM;
  }

  /**
   * Тойргуудын харагдах төвийг px-ээр түлхэж, буцаад LatLng болгоно. marker-ын LatLng + iconAnchor нь
   * дугуйн төвийг түлхсэн байрлалд тавина (түлхэлтгүй үед дүүргийн marker яг нэрийн цэг дээр байна).
   */
  function layoutCircles(circles: readonly Circle[], zoom: number): Map<string, L.LatLng> {
    const discs: Disc[] = circles.map((c) => {
      const p = map.project(c.anchor, zoom);
      return { x: p.x, y: p.y - c.lift, r: circleSize(c.count) / 2 };
    });
    spreadDiscs(discs);
    const positions = new Map<string, L.LatLng>();
    circles.forEach((c, i) => positions.set(c.key, map.unproject(L.point(discs[i].x, discs[i].y + c.lift), zoom)));
    return positions;
  }

  function frameFor(zoom: number): Frame {
    const cached = frames.get(zoom);
    if (cached) return cached;
    const circles = FICTIONAL_PLACES.filter((place) => isBubble(place, zoom)).map(placeCircle);
    const singles: FictionalPoint[] = [];
    for (const { members, at } of groupingAt(zoom).groups) {
      if (members.length === 1) singles.push(members[0]);
      else circles.push(groupCircle(members, at, zoom));
    }
    const frame = { circles, positions: layoutCircles(circles, zoom), singles };
    frames.set(zoom, frame);
    return frame;
  }

  function circleMarker(circle: Circle, at: L.LatLng): L.Marker {
    const step = rankIndex(circle.count);
    const size = circleSize(circle.count);
    const count = formatCount(circle.count);
    const label = `${circle.name}: ${count} жишээ цэг`;
    const open = () => on.circleClick(circle.focus());
    return activateOnKey(
      L.marker(at, {
        icon: L.divIcon({
          className: `osm-rank osm-rank--${step}`,
          // Тоо нь aria-hidden: товчны нэр title-аас ("<газар>: N жишээ цэг") ирнэ.
          html: `<span class="osm-rank__disc" style="${rankStyle(step)}" aria-hidden="true">${count}</span>`,
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2 + circle.lift],
          tooltipAnchor: [0, -(size / 2 + circle.lift + 2)],
        }),
        title: label,
        alt: label,
        keyboard: true,
        riseOnHover: true,
        zIndexOffset: 100 + step,
      })
        .bindTooltip(`<strong>${circle.name}</strong><span>${count} жишээ цэг</span>`, {
          direction: "top",
          className: "osm-tip",
          opacity: 1,
        })
        .on("click", open),
      open,
    );
  }

  function pointMarker(point: FictionalPoint, place: FictionalPlace): L.Marker {
    return L.marker([point.lat, point.lng], {
      // Ойроос харахад бүх цэг ижил тэмдэгтэй: өнгө, тоо нь зөвхөн тойрогт.
      icon: POINT_ICON,
      // Цэг олон тул Tab-аар дамжихгүй; тойрог нь гараар ажиллана.
      keyboard: false,
    })
      .bindTooltip(`<strong>${point.name}</strong><span>${place.name}, жишээ өгөгдөл</span>`, {
        direction: "top",
        className: "osm-tip",
        opacity: 1,
      })
      .on("click", () => on.pointClick(point, place));
  }

  function show(key: string, at: L.LatLng, create: () => L.Marker) {
    const existing = rendered.get(key);
    if (existing) {
      // Байгаа marker-ыг хадгална: Tab-аар сонгосон тойргийн focus алдагдахгүй.
      if (!existing.getLatLng().equals(at)) existing.setLatLng(at);
      return;
    }
    const marker = create();
    rendered.set(key, marker);
    group.addLayer(marker);
  }

  function sync() {
    if (!visible) return;
    const zoom = map.getZoom();
    const frame = frameFor(zoom);
    const view = map.getBounds().pad(VIEW_PAD);
    const wanted = new Set<string>();

    for (const circle of frame.circles) {
      const at = frame.positions.get(circle.key) ?? circle.anchor;
      if (!view.contains(at)) continue;
      wanted.add(circle.key);
      show(circle.key, at, () => circleMarker(circle, at));
    }

    for (const point of frame.singles) {
      const place = placeById.get(point.placeId);
      if (!place || !view.contains([point.lat, point.lng])) continue;
      const key = `p:${point.id}`;
      wanted.add(key);
      show(key, L.latLng(point.lat, point.lng), () => pointMarker(point, place));
    }

    for (const [key, marker] of rendered) {
      if (wanted.has(key)) continue;
      // Enter-ээр нээсэн тойрог задарч устахад focus <body> руу унахгүй, газрын зураг дээр үлдэнэ.
      if (marker.getElement()?.contains(document.activeElement)) map.getContainer().focus({ preventScroll: true });
      group.removeLayer(marker);
      rendered.delete(key);
    }
  }

  function setVisible(next: boolean) {
    if (next === visible) return;
    visible = next;
    if (visible) {
      sync();
      return;
    }
    group.clearLayers();
    rendered.clear();
  }

  map.on("zoomend moveend", sync);

  return {
    setVisible,
    remove: () => {
      map.off("zoomend moveend", sync);
      setVisible(false);
      group.remove();
    },
  };
}
