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

// Зохиомол (жишээ) цэгүүдийн давхарга. Холоос харахад газар бүр нэг бөөгнөрөл (тоотой дугуй),
// ойртуулахад тухайн газрын цэгүүд тус тусдаа харагдана. Өнгө нь газрын нийт тоогоор тогтоно.

/** Үүнээс ойртуулахад аймгийн бөөгнөрөл цэгүүдэд задарна. */
const AIMAG_POINTS_MIN_ZOOM = 8;
/** Үүнээс ойртуулахад нийслэлийн бөөгнөрөл дүүргүүдийн бөөгнөрөлд задарна. */
const CAPITAL_SPLIT_ZOOM = 10;
/** Үүнээс ойртуулахад дүүргийн бөөгнөрөл цэгүүдэд задарна. */
const DISTRICT_POINTS_MIN_ZOOM = 12;

/** Бөөгнөрлийн диаметр (px) шат бүрээр, хүрээ ба нарийн шугамыг оруулаад. Өнгөөс гадна хэмжээ ч ялгана. */
const BUBBLE_SIZES = [30, 33, 36, 40, 44, 48] as const;
/** Зэргэлдээ бөөгнөрлүүдийн хоорондох хамгийн бага зай (px). */
const BUBBLE_GAP = 4;
const NUDGE_ROUNDS = 40;
/** Дүүргийн бөөгнөрлийн доод ирмэг дүүргийн нэрээс дээш ийм зайтай (px) байна. */
const DISTRICT_LIFT = 10;

/** Цэгийн дарах талбай (px); харагдах цэг нь 12 px. */
const POINT_HIT = 28;
/** Цэгүүдийг дэлгэцээс бага зэрэг илүү хүрээнд зурна (чирэхэд ирмэг хоосон харагдахгүй). */
const VIEW_PAD = 0.3;

/** Бөөгнөрөл дээр дарахад очих хамгийн бага томруулалт: тухайн газрын цэгүүд (нийслэлд дүүргүүд) харагдана. */
const FOCUS_MIN_ZOOM: Readonly<Record<FictionalPlaceKind, number>> = {
  aimag: AIMAG_POINTS_MIN_ZOOM,
  capital: CAPITAL_SPLIT_ZOOM,
  district: DISTRICT_POINTS_MIN_ZOOM,
};

export type FocusTarget = { bounds: L.LatLngBounds; minZoom: number };

export type PointsLayer = {
  setVisible(visible: boolean): void;
  remove(): void;
};

type PointsLayerEvents = {
  pointClick(point: FictionalPoint, place: FictionalPlace): void;
  placeClick(target: FocusTarget): void;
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

/** Бөөгнөрлийн диаметр ба түүний төв нь газрын цэгээс хэдэн px дээр байх. */
function bubbleGeometry(place: FictionalPlace): { size: number; lift: number } {
  const size = BUBBLE_SIZES[rankIndex(place.count)];
  return { size, lift: place.kind === "district" ? DISTRICT_LIFT + size / 2 : 0 };
}

/** Өнгийг RANK_STEPS-ээс шууд авна (тайлбарын хүснэгттэй нэг эх сурвалж). */
function rankStyle(step: number): string {
  const { color, ink } = RANK_STEPS[step];
  return `--rank-fill:${color};--rank-ink:${ink}`;
}

/** Давхцсан дугуйнуудыг дэлгэцийн px-ээр бие биеэсээ түлхэж холдуулна (байрыг шууд өөрчилнө). */
function spreadDiscs(discs: Disc[]): void {
  for (let round = 0; round < NUDGE_ROUNDS; round++) {
    let moved = false;
    for (let i = 0; i < discs.length; i++) {
      for (let j = i + 1; j < discs.length; j++) {
        const a = discs[i];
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
    }
    if (!moved) break;
  }
}

function focusTarget(place: FictionalPlace): FocusTarget {
  const b = place.bounds;
  return { bounds: L.latLngBounds([b.south, b.west], [b.north, b.east]), minZoom: FOCUS_MIN_ZOOM[place.kind] };
}

/**
 * Газрын зураг дээр зохиомол цэгүүдийн давхаргыг нэмнэ. Анх нуугдсан байна; setVisible(true)-ээр харуулна.
 * Бөөгнөрөл, цэг дээр дарах нь газрын зургийн click (цэг сонгох) руу дамжихгүй (marker-ын
 * bubblingMouseEvents анхдагчаар false).
 */
export function addPointsLayer(map: L.Map, on: PointsLayerEvents): PointsLayer {
  const pointsByPlace = new Map<string, FictionalPoint[]>();
  for (const p of FICTIONAL_POINTS) {
    const list = pointsByPlace.get(p.placeId);
    if (list) list.push(p);
    else pointsByPlace.set(p.placeId, [p]);
  }

  const group = L.layerGroup().addTo(map);
  /** Зурагдсан marker-ууд: "b:<placeId>" (бөөгнөрөл), "p:<pointId>" (цэг). */
  const rendered = new Map<string, L.Marker>();
  /** Томруулалт бүрийн бөөгнөрлийн байрлал (түлхэлтийн дараах). */
  const layouts = new Map<number, Map<string, L.LatLng>>();
  let visible = false;

  /**
   * Бөөгнөрлүүдийн харагдах төвийг px-ээр түлхэж, буцаад LatLng болгоно. marker-ын LatLng + iconAnchor нь
   * дугуйн төвийг түлхсэн байрлалд тавина (түлхэлтгүй үед дүүргийн marker яг нэрийн цэг дээр байна).
   */
  function bubbleLayout(zoom: number, places: readonly FictionalPlace[]): Map<string, L.LatLng> {
    const cached = layouts.get(zoom);
    if (cached) return cached;
    const discs: Disc[] = places.map((place) => {
      const { size, lift } = bubbleGeometry(place);
      const p = map.project([place.anchor.lat, place.anchor.lng], zoom);
      return { x: p.x, y: p.y - lift, r: size / 2 };
    });
    spreadDiscs(discs);
    const layout = new Map<string, L.LatLng>();
    places.forEach((place, i) => {
      const { lift } = bubbleGeometry(place);
      layout.set(place.id, map.unproject(L.point(discs[i].x, discs[i].y + lift), zoom));
    });
    layouts.set(zoom, layout);
    return layout;
  }

  function bubbleMarker(place: FictionalPlace, at: L.LatLng): L.Marker {
    const step = rankIndex(place.count);
    const { size, lift } = bubbleGeometry(place);
    const count = formatCount(place.count);
    const label = `${place.name}: ${count} жишээ цэг`;
    const open = () => on.placeClick(focusTarget(place));
    return activateOnKey(
      L.marker(at, {
        icon: L.divIcon({
          className: `osm-rank osm-rank--${step}`,
          // Тоо нь aria-hidden: товчны нэр title-аас ("<газар>: N жишээ цэг") ирнэ.
          html: `<span class="osm-rank__disc" style="${rankStyle(step)}" aria-hidden="true">${count}</span>`,
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2 + lift],
          tooltipAnchor: [0, -(size / 2 + lift + 2)],
        }),
        title: label,
        alt: label,
        keyboard: true,
        riseOnHover: true,
        zIndexOffset: 100 + step,
      })
        .bindTooltip(`<strong>${place.name}</strong><span>${count} жишээ цэг</span>`, {
          direction: "top",
          className: "osm-tip",
          opacity: 1,
        })
        .on("click", open),
      open,
    );
  }

  function pointMarker(point: FictionalPoint, place: FictionalPlace): L.Marker {
    const step = rankIndex(place.count);
    return L.marker([point.lat, point.lng], {
      icon: L.divIcon({
        className: `osm-fpoint osm-fpoint--${step}`,
        html: `<span class="osm-fpoint__dot" style="${rankStyle(step)}"></span>`,
        iconSize: [POINT_HIT, POINT_HIT],
        iconAnchor: [POINT_HIT / 2, POINT_HIT / 2],
        tooltipAnchor: [0, -8],
      }),
      // Цэг олон тул Tab-аар дамжихгүй; бөөгнөрөл нь гараар ажиллана.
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
      // Байгаа marker-ыг хадгална: Tab-аар сонгосон бөөгнөрлийн focus алдагдахгүй.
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
    const wanted = new Set<string>();

    const bubbles = FICTIONAL_PLACES.filter((place) => isBubble(place, zoom));
    const layout = bubbleLayout(zoom, bubbles);
    for (const place of bubbles) {
      const key = `b:${place.id}`;
      const at = layout.get(place.id);
      if (!at) continue;
      wanted.add(key);
      show(key, at, () => bubbleMarker(place, at));
    }

    const view = map.getBounds().pad(VIEW_PAD);
    for (const place of FICTIONAL_PLACES) {
      if (!showsPoints(place, zoom)) continue;
      for (const point of pointsByPlace.get(place.id) ?? []) {
        if (!view.contains([point.lat, point.lng])) continue;
        const key = `p:${point.id}`;
        wanted.add(key);
        show(key, L.latLng(point.lat, point.lng), () => pointMarker(point, place));
      }
    }

    for (const [key, marker] of rendered) {
      if (wanted.has(key)) continue;
      // Enter-ээр нээсэн бөөгнөрөл цэгүүдэд задарч устахад focus <body> руу унахгүй, газрын зураг дээр үлдэнэ.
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
