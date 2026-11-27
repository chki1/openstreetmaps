import { MONGOLIA_OUTLINE_FLAT } from "./mongolia-outline";

export type LatLng = { lat: number; lng: number };
export type LatLngPair = [lat: number, lng: number];

/** Монгол Улсын хилийн цагираг, [өргөрөг, уртраг] хосоор. */
export const MONGOLIA_RING: readonly LatLngPair[] = (() => {
  const ring: LatLngPair[] = [];
  for (let i = 0; i + 1 < MONGOLIA_OUTLINE_FLAT.length; i += 2) {
    ring.push([MONGOLIA_OUTLINE_FLAT[i], MONGOLIA_OUTLINE_FLAT[i + 1]]);
  }
  return ring;
})();

/** Хилийг бүрэн агуулах хамгийн бага тэгш өнцөгт. */
export const MONGOLIA_BBOX = (() => {
  let south = 90;
  let north = -90;
  let west = 180;
  let east = -180;
  for (const [lat, lng] of MONGOLIA_RING) {
    if (lat < south) south = lat;
    if (lat > north) north = lat;
    if (lng < west) west = lng;
    if (lng > east) east = lng;
  }
  return { south, north, west, east } as const;
})();

/** Газрын зургийг чирэх хязгаар: хилээс бага зэрэг өргөн тул хилийн ойролцоох газар ч төвд гарч чадна. */
export const MONGOLIA_PAN_LIMIT = {
  south: MONGOLIA_BBOX.south - 1.2,
  north: MONGOLIA_BBOX.north + 1.2,
  west: MONGOLIA_BBOX.west - 2.5,
  east: MONGOLIA_BBOX.east + 2.5,
} as const;

/** Улаанбаатар: байршил тодорхойгүй үед хайлтыг энд ойртуулна. */
export const ULAANBAATAR: LatLng = { lat: 47.9184, lng: 106.9177 };

function insideRing(lat: number, lng: number): boolean {
  // Ray casting: x = уртраг, y = өргөрөг.
  let inside = false;
  const ring = MONGOLIA_RING;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [yi, xi] = ring[i];
    const [yj, xj] = ring[j];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function withinKmOfBorder(lat: number, lng: number, km: number): boolean {
  // Жижиг зайд хавтгай ойролцооллоор хангалттай нарийвчлалтай.
  const kx = 111.32 * Math.cos((lat * Math.PI) / 180);
  const ky = 110.57;
  const ring = MONGOLIA_RING;
  const limit = km * km;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const ax = (ring[j][1] - lng) * kx;
    const ay = (ring[j][0] - lat) * ky;
    const dx = (ring[i][1] - lng) * kx - ax;
    const dy = (ring[i][0] - lat) * ky - ay;
    const len2 = dx * dx + dy * dy;
    const t = len2 > 0 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2)) : 0;
    const px = ax + t * dx;
    const py = ay + t * dy;
    if (px * px + py * py <= limit) return true;
  }
  return false;
}

/**
 * Цэг Монгол Улсын нутаг дэвсгэрт байгаа эсэх.
 * Хилийн шугам ~800 м нарийвчлалтай тул `toleranceKm`-ээр хилийн ойролцоох цэгийг зөвшөөрч болно.
 */
export function isInMongolia(lat: number, lng: number, toleranceKm = 0): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  const pad = toleranceKm / 70; // градусаар, илүү өргөнөөр
  const b = MONGOLIA_BBOX;
  if (lat < b.south - pad || lat > b.north + pad || lng < b.west - pad || lng > b.east + pad) return false;
  if (insideRing(lat, lng)) return true;
  return toleranceKm > 0 && withinKmOfBorder(lat, lng, toleranceKm);
}
