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
/** UNGROUPED_ZOOM-оос ойроос бараг нэг цэг дээр давхарсан цэгүүдийг (px) нэг овоолго болгоно. */
const STACK_RADIUS = 10;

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
/**
 * Томруулахад тойрог задрах / нэгдэх хөдөлгөөн. Зөвхөн дотор талын span-ийн transform, opacity-г
 * хөдөлгөнө: Leaflet marker-ын өөрийн transform-оор байрлалаа тогтоодог.
 */
const MOTION = {
  /** Нэг дор үүнээс олон marker өөрчлөгдвөл хөдөлгөөнгүй. */
  maxMarkers: 300,
  /** Үүнээс олон түвшин үсэрвэл хөдөлгөөнгүй. */
  maxZoomStep: 2,
  split: { duration: 360, easing: "cubic-bezier(0.32, 0.72, 0, 1)" },
  splitParent: { duration: 200, easing: "cubic-bezier(0.32, 0.72, 0, 1)" },
  merge: { duration: 320, easing: "cubic-bezier(0.32, 0.72, 0, 1)" },
  mergeParent: { duration: 200, delay: 140, easing: "cubic-bezier(0.32, 0.72, 0, 1)" },
  /** Давхарласан цэгүүдийг сүлжих (spiderfy) хөдөлгөөн. */
  spider: { duration: 360, easing: "cubic-bezier(0.32, 0.72, 0, 1)" },
  /** prefers-reduced-motion: reduce үед зөвхөн шинэ marker богино хугацаанд тодорно. */
  fade: { duration: 120, easing: "linear" },
} as const;

/** Цэгүүдийг дэлгэцээс бага зэрэг илүү хүрээнд зурна (чирэхэд ирмэг хоосон харагдахгүй). */
const VIEW_PAD = 0.3;

/** Газрын тойрог дээр дарахад очих хамгийн бага томруулалт: тухайн газрын цэгүүд (нийслэлд дүүргүүд) харагдана. */
const FOCUS_MIN_ZOOM: Readonly<Record<FictionalPlaceKind, number>> = {
  aimag: AIMAG_POINTS_MIN_ZOOM,
  capital: CAPITAL_SPLIT_ZOOM,
  district: DISTRICT_POINTS_MIN_ZOOM,
};

/** Тойрог дээр дарахад очих хэсэг: bounds-ийг багтаах томруулалтыг minZoom..maxZoom-д хязгаарлана. */
/**
 * Тойрог дээр дарахад очих газар. center: нэртэй газрын өөрийн төв (аймгийн төв, нийслэлд Сүхбаатарын
 * талбай, дүүргийн нэрийн цэг). Байхгүй бол (нэргүй цэгийн бүлэг) bounds-ийн төв рүү очно.
 */
export type FocusTarget = { bounds: L.LatLngBounds; minZoom: number; maxZoom: number; center?: L.LatLng };

export type PointsLayer = {
  setVisible(visible: boolean): void;
  /** Нээлттэй сүлжээг хураана; хураасан бол true (газрын зургийн click-ийг залгина). */
  collapseSpider(): boolean;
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
  /** Энэ тойрогт орсон цэгүүд: томруулалт хооронд эцэг/хүүхэд тойргийг олоход. */
  members: readonly FictionalPoint[];
  /** Хамгийн ойрын томруулалтад давхарсан цэгүүдийн овоолго: дарахад ойртохгүй, сүлжинэ. */
  stack?: boolean;
  /** Дарах үед л тооцно (бүлгийн задрах түвшинг олоход бусад томруулалтын бүлэглэлт хэрэгтэй). */
  focus: () => FocusTarget;
};

type PointGroup = { members: FictionalPoint[]; at: L.LatLng };

/** Нэг томруулалтын бүлэглэлт: бүлгүүд ба цэг бүр аль бүлэгт (индекс) орсон. */
type Grouping = { groups: PointGroup[]; groupOf: Map<string, number> };

/** Нэг marker-ын харагдах төв ба доторх цэгүүд (хөдөлгөөнд). */
type Spot = { at: L.LatLng; lift: number; members: readonly FictionalPoint[] };

/**
 * Нэг томруулалтын зураглал: тойргууд (түлхсэн байрлалтай) ба ганц цэгүүд. owner нь цэг бүрийг аль marker
 * харуулж байгааг (түлхүүр), spots нь marker бүрийн байрлалыг хадгална.
 */
type Frame = {
  circles: Circle[];
  positions: Map<string, L.LatLng>;
  singles: FictionalPoint[];
  owner: Map<string, string>;
  spots: Map<string, Spot>;
};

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
  return {
    bounds: L.latLngBounds([b.south, b.west], [b.north, b.east]),
    minZoom,
    maxZoom: minZoom + PLACE_FOCUS_RANGE,
    // Цэгүүдийн хүрээний төв биш: алс дүүрэг/хөдөөний цэгүүд түүнийг хазайлгадаг (жишээ нь нийслэл Налайх руу).
    center: L.latLng(place.anchor.lat, place.anchor.lng),
  };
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
  /** Тойрог дарсны дараа очих газар хүрэхэд задрах хөдөлгөөний эх (тойргийн төв ба доторх цэгүүд). */
  let pendingSplit: { members: Set<string>; at: L.LatLng; expires: number } | null = null;
  /** Нээлттэй сүлжээ: hub (овоолгын тойрог), legs (сүлжсэн цэгүүд ба төвөөс хазайлт). */
  let spider: { key: string; hub: L.Marker; legs: { marker: L.Marker; offset: L.Point }[]; busy: boolean } | null = null;

  const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /** Нийслэлийн цэгүүд нь түүний дүүргүүдийнх. */
  function placeMembers(place: FictionalPlace): FictionalPoint[] {
    if (place.kind !== "capital") return pointsByPlace.get(place.id) ?? [];
    return FICTIONAL_PLACES.filter((p) => p.parentId === place.id).flatMap((p) => pointsByPlace.get(p.id) ?? []);
  }

  function placeCircle(place: FictionalPlace): Circle {
    const size = circleSize(place.count);
    return {
      key: `b:${place.id}`,
      name: place.name,
      anchor: L.latLng(place.anchor.lat, place.anchor.lng),
      count: place.count,
      lift: place.kind === "district" ? DISTRICT_LIFT + size / 2 : 0,
      members: placeMembers(place),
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
      members: points,
      stack: zoom >= UNGROUPED_ZOOM,
      // Бүлэг яг задрах түвшинд очно (supercluster-ийн getClusterExpansionZoom шиг): дутуу ч, хэт ч ойртохгүй.
      focus: () => {
        const z = expansionZoom(points, zoom);
        return { bounds: L.latLngBounds(points.map((p) => [p.lat, p.lng])), minZoom: z, maxZoom: z };
      },
    };
  }

  /**
   * Цэгүүдийг дэлгэцийн px-ээр бүлэглэнэ (дэлхийн px координат, тухайн томруулалтад): бүлэглээгүй дараагийн
   * цэгийг аваад, түүнээс радиус (GROUP_RADIUS, ойроос STACK_RADIUS) дотор байгаа бүлэглээгүй бүх цэгийг нэгтгэж, дунджид нь тавина.
   */
  function groupingAt(zoom: number): Grouping {
    const cached = groupings.get(zoom);
    if (cached) return cached;

    const points: FictionalPoint[] = [];
    for (const place of FICTIONAL_PLACES) {
      if (showsPoints(place, zoom)) points.push(...(pointsByPlace.get(place.id) ?? []));
    }
    // Ойроос бүлэглэлт байхгүй, зөвхөн яг давхарсан цэгүүд овоолго болно (STACK_RADIUS).
    const radius = zoom >= UNGROUPED_ZOOM ? STACK_RADIUS : GROUP_RADIUS;
    const groups: PointGroup[] = [];
    const xy = points.map((p) => map.project([p.lat, p.lng], zoom));
    const grid = buildGrid(xy, radius);
    const taken = new Uint8Array(points.length);
    points.forEach((seed, i) => {
      if (taken[i]) return;
      taken[i] = 1;
      const idx = [i];
      for (const j of neighbours(grid, xy[i].x, xy[i].y, radius)) {
        if (taken[j] || xy[i].distanceTo(xy[j]) > radius) continue;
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
    const positions = layoutCircles(circles, zoom);
    const owner = new Map<string, string>();
    const spots = new Map<string, Spot>();
    const addSpot = (key: string, spot: Spot) => {
      spots.set(key, spot);
      for (const p of spot.members) owner.set(p.id, key);
    };
    for (const c of circles) addSpot(c.key, { at: positions.get(c.key) ?? c.anchor, lift: c.lift, members: c.members });
    for (const p of singles) addSpot(`p:${p.id}`, { at: L.latLng(p.lat, p.lng), lift: 0, members: [p] });
    const frame = { circles, positions, singles, owner, spots };
    frames.set(zoom, frame);
    return frame;
  }

  function circleMarker(circle: Circle, at: L.LatLng): L.Marker {
    const step = rankIndex(circle.count);
    const size = circleSize(circle.count);
    const count = formatCount(circle.count);
    const label = `${circle.name}: ${count} жишээ цэг`;
    const open = () => {
      // Овоолго: ойртуулахгүй, цэгүүдийг сүлжинэ.
      if (circle.stack) {
        toggleSpider(circle, marker);
        return;
      }
      // Очсоны дараа доторх цэгүүд энэ тойргийн төвөөс задрана.
      pendingSplit = {
        members: new Set(circle.members.map((p) => p.id)),
        at: marker.getLatLng(),
        expires: performance.now() + 2500,
      };
      on.circleClick(circle.focus());
    };
    const marker: L.Marker = L.marker(at, {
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
      .on("click", open);
    return activateOnKey(marker, open);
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

  /** Шинээр нэмсэн marker-ыг буцаана (байсан бол null). */
  function show(key: string, at: L.LatLng, create: () => L.Marker): L.Marker | null {
    const existing = rendered.get(key);
    if (existing) {
      // Байгаа marker-ыг хадгална: Tab-аар сонгосон тойргийн focus алдагдахгүй.
      if (!existing.getLatLng().equals(at)) existing.setLatLng(at);
      return null;
    }
    const marker = create();
    rendered.set(key, marker);
    group.addLayer(marker);
    return marker;
  }

  /** Өмнөх sync-ийн томруулалт: зөвхөн томруулалт өөрчлөгдөхөд хөдөлгөөн гарна (чирэхэд биш). */
  let lastZoom: number | null = null;
  const running = new Set<Animation>();
  /** Задарч/нэгдэж алга болж буй хуучин marker-ууд: дарагдахгүй, хөдөлгөөн дуусахад устана. */
  const ghosts = new Set<L.Marker>();

  /** Явагдаж буй хөдөлгөөнийг зогсоож, үлдсэн хуучин marker-уудыг шууд устгана. */
  function stopMotion() {
    closeSpider(false);
    for (const animation of running) animation.cancel();
    running.clear();
    for (const ghost of ghosts) group.removeLayer(ghost);
    ghosts.clear();
  }

  function play(marker: L.Marker, keyframes: Keyframe[], timing: KeyframeAnimationOptions, onDone?: () => void) {
    const inner = marker.getElement()?.firstElementChild;
    if (!(inner instanceof HTMLElement) || typeof inner.animate !== "function") {
      onDone?.();
      return;
    }
    const animation = inner.animate(keyframes, timing);
    running.add(animation);
    animation.finished
      .then(() => {
        running.delete(animation);
        onDone?.();
      })
      // cancel() хийхэд finished reject болно: stopMotion бүгдийг цэвэрлэсэн.
      .catch(() => running.delete(animation));
  }

  /** Тойргийн харагдах төв (одоогийн томруулалтын layer px). */
  function centerPx(spot: Spot): L.Point {
    return map.latLngToLayerPoint(spot.at).subtract([0, spot.lift]);
  }

  /** members-ийн ихэнхийг frame дээр харуулж буй marker-ын байрлал (томруулалт хоорондын эцэг/хүүхэд). */
  function partnerSpot(members: readonly FictionalPoint[], frame: Frame): Spot | undefined {
    const votes = new Map<string, number>();
    let best: string | undefined;
    let bestVotes = 0;
    for (const p of members) {
      const key = frame.owner.get(p.id);
      if (!key) continue;
      const n = (votes.get(key) ?? 0) + 1;
      votes.set(key, n);
      if (n > bestVotes) {
        best = key;
        bestVotes = n;
      }
    }
    return best === undefined ? undefined : frame.spots.get(best);
  }

  function offsetTo(from: Spot, to: Spot | undefined): string {
    if (!to) return "translate(0px, 0px)";
    const d = centerPx(to).subtract(centerPx(from));
    return `translate(${d.x}px, ${d.y}px)`;
  }

  function retire(marker: L.Marker) {
    marker.closeTooltip();
    const el = marker.getElement();
    el?.classList.add("osm-ghost");
    el?.setAttribute("aria-hidden", "true");
    el?.setAttribute("tabindex", "-1");
    ghosts.add(marker);
  }

  function dismiss(marker: L.Marker) {
    if (!ghosts.delete(marker)) return;
    group.removeLayer(marker);
  }

  /** Сүлжих байрлал (Leaflet.markercluster-ийн томьёо): цөөн бол тойрог, олон бол мушгиа. */
  function spiderOffsets(n: number): L.Point[] {
    const out: L.Point[] = [];
    if (n <= 9) {
      const leg = Math.max(30, (n * 30) / (2 * Math.PI));
      for (let i = 0; i < n; i++) {
        const angle = -Math.PI / 2 + (i * 2 * Math.PI) / n;
        out.push(L.point(leg * Math.cos(angle), leg * Math.sin(angle)));
      }
      return out;
    }
    let leg = 11;
    let angle = 0;
    for (let i = 0; i < n; i++) {
      angle += 28 / leg + i * 0.0005;
      out.push(L.point(leg * Math.cos(angle), leg * Math.sin(angle)));
      leg += (2 * Math.PI * 5) / angle;
    }
    return out;
  }

  function openSpider(circle: Circle, hub: L.Marker) {
    closeSpider(false);
    const center = map.latLngToLayerPoint(hub.getLatLng());
    const offsets = spiderOffsets(circle.members.length);
    const hubEl = hub.getElement();
    const state = { key: circle.key, hub, legs: [] as { marker: L.Marker; offset: L.Point }[], busy: true };
    spider = state;
    const animate = !reducedMotion();
    hubEl?.classList.add("osm-spider-hub");
    if (animate) play(hub, [{ opacity: 1 }, { opacity: 0.35 }], { ...MOTION.spider, fill: "backwards" });

    let pending = 0;
    circle.members.forEach((point, i) => {
      const place = placeById.get(point.placeId);
      if (!place) return;
      const offset = offsets[i];
      const marker = pointMarker(point, place);
      marker.setLatLng(map.layerPointToLatLng(center.add(offset)));
      marker.setZIndexOffset(1000);
      group.addLayer(marker);
      state.legs.push({ marker, offset });
      if (!animate) return;
      pending++;
      play(
        marker,
        [
          { transform: `translate(${-offset.x}px, ${-offset.y}px) scale(0.3)`, opacity: 0 },
          { transform: "translate(0px, 0px) scale(1)", opacity: 1 },
        ],
        { ...MOTION.spider, delay: Math.min(i * 12, 120), fill: "backwards" },
        () => {
          if (--pending === 0) state.busy = false;
        },
      );
    });
    if (pending === 0) state.busy = false;
  }

  /** Сүлжээг хураана; хураасан бол true. animated=false бол шууд. */
  function closeSpider(animated: boolean): boolean {
    const current = spider;
    if (!current) return false;
    spider = null;
    const hubEl = current.hub.getElement();
    hubEl?.classList.remove("osm-spider-hub");
    // Нээгдэж байх үед хураавал үсрэлт гаргахгүйн тулд шууд хураана.
    if (!animated || current.busy || reducedMotion()) {
      for (const { marker } of current.legs) group.removeLayer(marker);
      return true;
    }
    play(current.hub, [{ opacity: 0.35 }, { opacity: 1 }], MOTION.spider);
    for (const { marker, offset } of current.legs) {
      retire(marker);
      play(
        marker,
        [
          { transform: "translate(0px, 0px) scale(1)", opacity: 1 },
          { transform: `translate(${-offset.x}px, ${-offset.y}px) scale(0.3)`, opacity: 0 },
        ],
        { ...MOTION.spider, fill: "forwards" },
        () => dismiss(marker),
      );
    }
    return true;
  }

  function toggleSpider(circle: Circle, hub: L.Marker) {
    if (spider?.busy) return;
    if (spider?.key === circle.key) closeSpider(true);
    else openSpider(circle, hub);
  }

  /**
   * Томруулалт өөрчлөгдөхөд: ойртуулахад шинэ тойрог/цэг эцэг тойргийн байрнаас гарч ирж, эцэг нь багасан
   * алга болно; холдуулахад эсрэгээр. Хэт олон marker эсвэл том үсрэлтэд хөдөлгөөнгүй.
   */
  function animateZoom(
    from: number,
    to: number,
    added: readonly [string, L.Marker][],
    removed: readonly [string, L.Marker][],
  ): boolean {
    // Тойрог дарсны дараах очилт: том үсрэлт ч гэсэн тэр тойргоос задрах хөдөлгөөн гарна.
    const focus = pendingSplit && pendingSplit.expires > performance.now() && to > from ? pendingSplit : null;
    const bigStep = Math.abs(to - from) > MOTION.maxZoomStep;
    if (bigStep && !focus) return false;
    if (added.length + removed.length > MOTION.maxMarkers) return false;
    if (reducedMotion()) {
      for (const [, marker] of added) play(marker, [{ opacity: 0 }, { opacity: 1 }], MOTION.fade);
      return false;
    }
    const oldFrame = frameFor(from);
    const newFrame = frameFor(to);
    const zoomingIn = to > from;

    for (const [key, marker] of added) {
      const spot = newFrame.spots.get(key);
      if (!spot) continue;
      if (zoomingIn && focus && spot.members.every((p) => focus.members.has(p.id))) {
        // Дарсан тойргийн төвөөс гарна.
        const d = map.latLngToLayerPoint(focus.at).subtract(centerPx(spot));
        play(
          marker,
          [
            { transform: `translate(${d.x}px, ${d.y}px) scale(0.3)`, opacity: 0 },
            { transform: "translate(0px, 0px) scale(1)", opacity: 1 },
          ],
          MOTION.split,
        );
      } else if (zoomingIn && focus && bigStep) {
        play(marker, [{ opacity: 0 }, { opacity: 1 }], MOTION.fade);
      } else if (zoomingIn) {
        const start = offsetTo(spot, partnerSpot(spot.members, oldFrame));
        play(
          marker,
          [
            { transform: `${start} scale(0.3)`, opacity: 0 },
            { transform: "translate(0px, 0px) scale(1)", opacity: 1 },
          ],
          MOTION.split,
        );
      } else {
        play(
          marker,
          [
            { transform: "scale(0.6)", opacity: 0 },
            { transform: "scale(1)", opacity: 1 },
          ],
          { ...MOTION.mergeParent, fill: "backwards" },
        );
      }
    }

    for (const [key, marker] of removed) {
      retire(marker);
      const spot = oldFrame.spots.get(key);
      if (zoomingIn || !spot) {
        play(
          marker,
          [
            { transform: "scale(1)", opacity: 1 },
            { transform: "scale(0.6)", opacity: 0 },
          ],
          { ...MOTION.splitParent, fill: "forwards" },
          () => dismiss(marker),
        );
      } else {
        const end = offsetTo(spot, partnerSpot(spot.members, newFrame));
        play(
          marker,
          [
            { transform: "translate(0px, 0px) scale(1)", opacity: 1 },
            { transform: `${end} scale(0.4)`, opacity: 0 },
          ],
          { ...MOTION.merge, fill: "forwards" },
          () => dismiss(marker),
        );
      }
    }
    return true;
  }

  function sync() {
    if (!visible) return;
    const zoom = map.getZoom();
    const previousZoom = lastZoom;
    lastZoom = zoom;
    const zoomed = previousZoom !== null && previousZoom !== zoom;
    if (zoomed) stopMotion();
    const frame = frameFor(zoom);
    const added: [string, L.Marker][] = [];
    const view = map.getBounds().pad(VIEW_PAD);
    const wanted = new Set<string>();

    for (const circle of frame.circles) {
      const at = frame.positions.get(circle.key) ?? circle.anchor;
      if (!view.contains(at)) continue;
      wanted.add(circle.key);
      const created = show(circle.key, at, () => circleMarker(circle, at));
      if (created) added.push([circle.key, created]);
    }

    for (const point of frame.singles) {
      const place = placeById.get(point.placeId);
      if (!place || !view.contains([point.lat, point.lng])) continue;
      const key = `p:${point.id}`;
      wanted.add(key);
      const created = show(key, L.latLng(point.lat, point.lng), () => pointMarker(point, place));
      if (created) added.push([key, created]);
    }

    const removed: [string, L.Marker][] = [];
    for (const [key, marker] of rendered) {
      if (wanted.has(key)) continue;
      // Enter-ээр нээсэн тойрог задарч устахад focus <body> руу унахгүй, газрын зураг дээр үлдэнэ.
      if (marker.getElement()?.contains(document.activeElement)) map.getContainer().focus({ preventScroll: true });
      rendered.delete(key);
      removed.push([key, marker]);
    }

    // Сүлжсэн овоолгын hub алга болбол сүлжээг шууд хураана.
    if (spider && !wanted.has(spider.key)) closeSpider(false);

    const animated = zoomed && previousZoom !== null && animateZoom(previousZoom, zoom, added, removed);
    if (!animated) for (const [, marker] of removed) group.removeLayer(marker);
    if (zoomed || (pendingSplit && pendingSplit.expires <= performance.now())) pendingSplit = null;
  }

  function setVisible(next: boolean) {
    if (next === visible) return;
    visible = next;
    if (visible) {
      sync();
      return;
    }
    closeSpider(false);
    stopMotion();
    pendingSplit = null;
    lastZoom = null;
    group.clearLayers();
    rendered.clear();
  }

  map.on("zoomend moveend", sync);
  // Шинэ томруулалт эхлэхэд өмнөх хөдөлгөөнийг цэвэрлэнэ: Leaflet-ийн томруулах хөдөлгөөний үеэр хуучин marker үлдэхгүй.
  map.on("zoomstart", stopMotion);

  return {
    setVisible,
    collapseSpider: () => closeSpider(true),
    remove: () => {
      map.off("zoomend moveend", sync);
      map.off("zoomstart", stopMotion);
      setVisible(false);
      group.remove();
    },
  };
}
