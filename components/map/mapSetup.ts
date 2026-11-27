import * as L from "leaflet";
import { MONGOLIA_BBOX, MONGOLIA_PAN_LIMIT, MONGOLIA_RING } from "../../lib/geo/mongolia";

// Газрын зургийн нийтлэг тохиргоо: /map хуудас болон "Эрсдэл мэдээлэх" маягтын байршил сонгогч
// хоёулаа ашиглана. Монгол Улсаас гадна талыг бүрэн далдалж, чирэх/холдуулах хязгаар тогтооно.

export type BasemapId = "standard" | "topo" | "satellite";

export type BasemapDef = {
  label: string;
  url: string;
  subdomains?: string;
  attribution: string;
  maxNativeZoom: number;
  /** Сонгогчид харуулах жижиг зураг (Улаанбаатар орчмын нэг tile). */
  preview: string;
  /** Зураг (хиймэл дагуул) бол харанхуй горимд урвуулахгүй. */
  photo?: boolean;
  /** Дээр нь давхарлах нэрийн давхарга (хот, суурин, хил). */
  labels?: { url: string; attribution: string; maxNativeZoom: number };
};

const OSM_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

export const BASEMAPS: Record<BasemapId, BasemapDef> = {
  standard: {
    label: "Стандарт",
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: OSM_ATTRIBUTION,
    maxNativeZoom: 19,
    preview: "https://tile.openstreetmap.org/6/51/22.png",
  },
  topo: {
    label: "Байр зүй",
    url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
    subdomains: "abc",
    attribution: `${OSM_ATTRIBUTION}, SRTM | Загвар: &copy; <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)`,
    maxNativeZoom: 17,
    preview: "https://a.tile.opentopomap.org/6/51/22.png",
  },
  // OpenStreetMap өөрөө хиймэл дагуулын зураггүй тул Esri World Imagery ашиглана.
  // Ашиглах нөхцөл: https://www.esri.com/en-us/legal/terms/full-master-agreement — их ачаалалтай
  // production-д ArcGIS бүртгэл/API түлхүүр шаардлагатай байж болно.
  satellite: {
    label: "Хиймэл дагуул",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: "Зураг &copy; Esri, Maxar, Earthstar Geographics, GIS User Community",
    maxNativeZoom: 18,
    preview: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/6/22/51",
    photo: true,
    labels: {
      url: "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
      attribution: "Нэр &copy; Esri",
      maxNativeZoom: 18,
    },
  },
};

export const BASEMAP_IDS = Object.keys(BASEMAPS) as BasemapId[];

const BASEMAP_KEY = "map:basemap:v1";

export function readBasemap(): BasemapId {
  try {
    const v = window.localStorage.getItem(BASEMAP_KEY);
    return v === "topo" || v === "standard" || v === "satellite" ? v : "standard";
  } catch {
    return "standard";
  }
}

export function writeBasemap(id: BasemapId): void {
  try {
    window.localStorage.setItem(BASEMAP_KEY, id);
  } catch {
    // Хувийн горимд хадгалж чадахгүй байж болно; тохиргоо зөвхөн энэ удаад хүчинтэй.
  }
}

export function mongoliaBounds(): L.LatLngBounds {
  const b = MONGOLIA_BBOX;
  return L.latLngBounds([b.south, b.west], [b.north, b.east]);
}

function panLimitBounds(): L.LatLngBounds {
  const p = MONGOLIA_PAN_LIMIT;
  return L.latLngBounds([p.south, p.west], [p.north, p.east]);
}

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export type MongoliaMap = {
  map: L.Map;
  setBasemap: (id: BasemapId) => void;
};

/**
 * Монгол Улсад хязгаарлагдсан газрын зураг үүсгэнэ:
 *  - хилээс гадна талыг "osm-mask" давхаргаар бүрэн бүрхэж, хилийг тодруулна;
 *  - tile-ыг зөвхөн Монгол орчмоос татна;
 *  - хязгаараас гадна чирэх боломжгүй, бүх нутгийг харуулахаас илүү холдуулахгүй.
 */
export function createMongoliaMap(
  container: HTMLElement,
  opts: { basemap: BasemapId; zoomControl?: boolean; scale?: boolean },
): MongoliaMap {
  const limit = panLimitBounds();
  const map = L.map(container, {
    zoomControl: false,
    maxBounds: limit,
    maxBoundsViscosity: 1,
    minZoom: 3,
    maxZoom: 19,
    worldCopyJump: false,
    zoomSnap: 1,
  });
  map.attributionControl.setPrefix(false);

  if (opts.zoomControl) {
    L.control.zoom({ position: "topleft", zoomInTitle: "Ойртуулах", zoomOutTitle: "Холдуулах" }).addTo(map);
  }
  if (opts.scale) {
    L.control.scale({ position: "bottomleft", imperial: false, maxWidth: 110 }).addTo(map);
  }

  // Давхаргын дараалал: tile (200) < маск (350) < хил (360) < бусад давхарга (400) < marker (600).
  for (const [name, z] of [
    ["osm-mask", "350"],
    ["osm-border", "360"],
  ] as const) {
    const pane = map.createPane(name);
    pane.style.zIndex = z;
    pane.style.pointerEvents = "none";
  }

  const world: L.LatLngTuple[] = [
    [-85, -180],
    [85, -180],
    [85, 180],
    [-85, 180],
  ];
  const ring: L.LatLngTuple[] = MONGOLIA_RING.map(([lat, lng]) => [lat, lng]);
  // Leaflet нь evenodd дүрмээр будах тул дотоод цагираг нь нүх болно.
  L.polygon([world, ring], {
    pane: "osm-mask",
    className: "osm-mask",
    interactive: false,
    stroke: false,
    fillOpacity: 1,
  }).addTo(map);
  L.polygon(ring, { pane: "osm-border", className: "osm-border-halo", interactive: false, fill: false, weight: 8 }).addTo(map);
  L.polygon(ring, { pane: "osm-border", className: "osm-border", interactive: false, fill: false, weight: 1.6 }).addTo(map);

  // Нэрийн давхарга нь tile-ийн дээр, маскийн доор байна (маск гадна талын нэрийг ч далдална).
  const labelsPane = map.createPane("osm-labels");
  labelsPane.style.zIndex = "300";
  labelsPane.style.pointerEvents = "none";

  let tiles: L.TileLayer | null = null;
  let labels: L.TileLayer | null = null;
  let current: BasemapId | null = null;
  function setBasemap(id: BasemapId) {
    if (id === current) return;
    const def = BASEMAPS[id];
    tiles?.remove();
    labels?.remove();
    labels = null;
    tiles = L.tileLayer(def.url, {
      attribution: def.attribution,
      subdomains: def.subdomains ?? "abc",
      maxNativeZoom: def.maxNativeZoom,
      maxZoom: 19,
      bounds: limit, // хязгаараас гадуурх tile-ыг огт татахгүй
      className: def.photo ? "osm-tiles osm-tiles--photo" : "osm-tiles osm-tiles--invertible",
    }).addTo(map);
    if (def.labels) {
      labels = L.tileLayer(def.labels.url, {
        attribution: def.labels.attribution,
        maxNativeZoom: def.labels.maxNativeZoom,
        maxZoom: 19,
        bounds: limit,
        pane: "osm-labels",
        className: "osm-tiles osm-tiles--labels",
      }).addTo(map);
    }
    // Хилийн өнгө зэргийг CSS-ээр дэвсгэрээс хамааруулна.
    container.dataset.basemap = id;
    current = id;
  }
  setBasemap(opts.basemap);

  // Бүх нутгийг багтаах хэмжээнээс илүү холдуулахгүй. Дэлгэцийн хэмжээ өөрчлөгдөхөд дахин тооцоолно.
  function updateMinZoom() {
    const size = map.getSize();
    if (size.x === 0 || size.y === 0) return;
    const z = map.getBoundsZoom(mongoliaBounds(), false);
    if (Number.isFinite(z)) map.setMinZoom(Math.max(3, Math.floor(z)));
  }
  updateMinZoom();
  map.on("resize", updateMinZoom);

  return { map, setBasemap };
}

export function pinIcon(): L.DivIcon {
  return L.divIcon({
    className: "osm-pin",
    html: '<span class="osm-pin__body"><span class="osm-pin__head"></span><span class="osm-pin__stem"></span></span>',
    iconSize: [30, 42],
    iconAnchor: [15, 41],
  });
}

/**
 * Цэгийг дэлгэцийн харагдах хэсгийн (доод самбараар халхлагдаагүй) төвд аваачна.
 * @param occludedBottom — доод самбарын харагдах өндөр (px)
 */
export function flyToVisible(map: L.Map, target: L.LatLngExpression, zoom: number, occludedBottom: number): void {
  const z = Math.min(Math.max(zoom, map.getMinZoom()), map.getMaxZoom());
  const point = map.project(L.latLng(target), z).add([0, occludedBottom / 2]);
  const center = map.unproject(point, z);
  if (prefersReducedMotion()) map.setView(center, z, { animate: false });
  else map.flyTo(center, z, { duration: 0.7 });
}

/** Цэг доод самбарын ард нуугдсан бол газрын зургийг бага зэрэг шилжүүлнэ (томруулалтыг өөрчлөхгүй). */
export function ensureVisible(map: L.Map, target: L.LatLngExpression, occludedBottom: number): void {
  const size = map.getSize();
  const p = map.latLngToContainerPoint(target);
  const visibleBottom = size.y - occludedBottom;
  const margin = 56;
  if (p.y > visibleBottom - margin || p.y < margin || p.x < margin || p.x > size.x - margin) {
    const dx = p.x - size.x / 2;
    const dy = p.y - visibleBottom / 2;
    map.panBy([dx, dy], { animate: !prefersReducedMotion() });
  }
}
