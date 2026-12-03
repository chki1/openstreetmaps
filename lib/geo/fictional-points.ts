// Зохиомол цэгүүд: аймаг, дүүрэг бүрт тогтмол seed-ээр үүсгэсэн жишээ өгөгдөл.
// Math.random ашиглахгүй тул сервер, клиент дээр үргэлж ижил үр дүн гарна.

import { AIMAG_CENTERS } from "./places";
import { UB_DISTRICTS, type UbDistrict } from "./ub-districts";
import { isInMongolia, type LatLng } from "./mongolia";
import { RANK_STEPS } from "./point-ranks";
import { haversineKm } from "./util";

export type FictionalPlaceKind = "aimag" | "capital" | "district";

export type FictionalBounds = { south: number; west: number; north: number; east: number };

export type FictionalPlace = {
  id: string;
  name: string;
  kind: FictionalPlaceKind;
  parentId: string | null;
  /** Аймаг, нийслэлийн хувьд төвийн байршил; дүүргийн хувьд нэрийн цэг. */
  anchor: LatLng;
  count: number;
  bounds: FictionalBounds;
};

export type FictionalPoint = {
  id: string;
  name: string;
  placeId: string;
  lat: number;
  lng: number;
};

export const FICTIONAL_SEED = 20261203;

const AIMAG_COUNT = 13;
const DISTRICT_COUNT = 6;
const CAPITAL_ID = "ulaanbaatar";
const MAX_ATTEMPTS = 500;

const AIMAG_RANK_PLAN = [0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 4, 4, 5];
const DISTRICT_RANK_PLAN = [0, 1, 1, 2, 2, 3];

/** Аймгийн цэгийг төвөөс тараах радиус (км). */
const DEFAULT_RADIUS_KM = 70;
const RADIUS_KM: Readonly<Record<string, number>> = { orkhon: 12, "darkhan-uul": 22, govisumber: 28 };

/**
 * Шат бүрийн тооны муж RANK_STEPS-ээс: 0-р шат 3-аас эхэлнэ (1–2 цэгтэй газар хэт хоосон),
 * сүүлийн (дээд хязгааргүй) шат 130 хүртэл.
 */
const MIN_PLACE_COUNT = 3;
const MAX_PLACE_COUNT = 130;
const COUNT_RANGE: readonly (readonly [number, number])[] = RANK_STEPS.map(
  (step) => [Math.max(step.min, MIN_PLACE_COUNT), step.max ?? MAX_PLACE_COUNT] as const,
);

type Random = () => number;

function mulberry32(seed: number): Random {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: readonly T[], rand: Random): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function randomInt(min: number, max: number, rand: Random): number {
  return min + Math.floor(rand() * (max - min + 1));
}

function countForStep(step: number, rand: Random): number {
  const [min, max] = COUNT_RANGE[step];
  return randomInt(min, max, rand);
}

function inRing(lat: number, lng: number, ring: readonly number[]): boolean {
  // Ray casting: x = уртраг, y = өргөрөг.
  let inside = false;
  const n = ring.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const yi = ring[2 * i];
    const xi = ring[2 * i + 1];
    const yj = ring[2 * j];
    const xj = ring[2 * j + 1];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function ringBounds(ring: readonly number[]): FictionalBounds {
  let south = 90;
  let north = -90;
  let west = 180;
  let east = -180;
  for (let i = 0; i + 1 < ring.length; i += 2) {
    const lat = ring[i];
    const lng = ring[i + 1];
    if (lat < south) south = lat;
    if (lat > north) north = lat;
    if (lng < west) west = lng;
    if (lng > east) east = lng;
  }
  return { south, west, north, east };
}

function pointsBounds(points: readonly FictionalPoint[]): FictionalBounds {
  let south = 90;
  let north = -90;
  let west = 180;
  let east = -180;
  for (const p of points) {
    if (p.lat < south) south = p.lat;
    if (p.lat > north) north = p.lat;
    if (p.lng < west) west = p.lng;
    if (p.lng > east) east = p.lng;
  }
  return { south, west, north, east };
}

function unionBounds(list: readonly FictionalBounds[]): FictionalBounds {
  return {
    south: Math.min(...list.map((b) => b.south)),
    west: Math.min(...list.map((b) => b.west)),
    north: Math.max(...list.map((b) => b.north)),
    east: Math.max(...list.map((b) => b.east)),
  };
}

/** Дүүргийн ойролцоо талбай (км²), шоелейс томъёо; зөвхөн харьцуулахад хэрэглэнэ. */
function ringAreaKm2(ring: readonly number[]): number {
  const meanLat = ringBounds(ring);
  const kx = 111.32 * Math.cos((((meanLat.south + meanLat.north) / 2) * Math.PI) / 180);
  const ky = 110.57;
  let sum = 0;
  const n = ring.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    sum += ring[2 * j + 1] * kx * (ring[2 * i] * ky) - ring[2 * i + 1] * kx * (ring[2 * j] * ky);
  }
  return Math.abs(sum) / 2;
}

/** Дүүргийн id нь аймгийн id-тай давхцаж болох тул (жишээ: "sukhbaatar") угтвар залгана. */
function districtPlaceId(district: UbDistrict): string {
  return `ub-${district.id}`;
}

function pointName(n: number): string {
  return `Жишээ цэг ${n}`;
}

function nearestCenterId(lat: number, lng: number): string {
  let best = AIMAG_CENTERS[0].id;
  let bestKm = Infinity;
  for (const c of AIMAG_CENTERS) {
    const km = haversineKm({ lat, lng }, c);
    if (km < bestKm) {
      bestKm = km;
      best = c.id;
    }
  }
  return best;
}

function insideAnyDistrict(lat: number, lng: number): boolean {
  return UB_DISTRICTS.some((d) => inRing(lat, lng, d.ring));
}

export function generateFictionalPoints(seed: number): { places: FictionalPlace[]; points: FictionalPoint[] } {
  const rand = mulberry32(seed);
  const places: FictionalPlace[] = [];
  const points: FictionalPoint[] = [];
  let serial = 0;

  const addPoint = (placeId: string, lat: number, lng: number): FictionalPoint => {
    serial += 1;
    const point: FictionalPoint = { id: `fp-${serial}`, name: pointName(serial), placeId, lat, lng };
    points.push(point);
    return point;
  };

  // Аймгууд: нийслэлээс бусад 21-ээс 13-г сонгоно.
  const aimagPool = AIMAG_CENTERS.filter((c) => c.id !== CAPITAL_ID);
  const aimags = shuffle(aimagPool, rand).slice(0, AIMAG_COUNT);
  const aimagPlan = shuffle(AIMAG_RANK_PLAN, rand);

  aimags.forEach((center, i) => {
    const target = countForStep(aimagPlan[i], rand);
    const radius = RADIUS_KM[center.id] ?? DEFAULT_RADIUS_KM;
    const kmPerLng = 111.32 * Math.cos((center.lat * Math.PI) / 180);
    const own: FictionalPoint[] = [];
    for (let k = 0; k < target; k++) {
      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        const dist = radius * Math.pow(rand(), 0.7);
        const angle = rand() * 2 * Math.PI;
        const lat = center.lat + (dist * Math.sin(angle)) / 110.57;
        const lng = center.lng + (dist * Math.cos(angle)) / kmPerLng;
        if (!isInMongolia(lat, lng, 0)) continue;
        if (insideAnyDistrict(lat, lng)) continue;
        if (nearestCenterId(lat, lng) !== center.id) continue;
        own.push(addPoint(center.id, lat, lng));
        break;
      }
    }
    if (own.length === 0) return;
    places.push({
      id: center.id,
      name: center.province,
      kind: "aimag",
      parentId: null,
      anchor: { lat: center.lat, lng: center.lng },
      count: own.length,
      bounds: pointsBounds(own),
    });
  });

  // Дүүргүүд: 9-өөс 6-г сонгоод талбайгаар нь өсөхөөр шатанд оноож, жижиг дүүрэг бага шат авна.
  const districts: UbDistrict[] = shuffle(UB_DISTRICTS, rand)
    .slice(0, DISTRICT_COUNT)
    .sort((a, b) => ringAreaKm2(a.ring) - ringAreaKm2(b.ring));
  const districtPlaces: FictionalPlace[] = [];

  districts.forEach((district, i) => {
    const target = countForStep(DISTRICT_RANK_PLAN[i], rand);
    const box = ringBounds(district.ring);
    const own: FictionalPoint[] = [];
    for (let k = 0; k < target; k++) {
      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        const lat = box.south + rand() * (box.north - box.south);
        const lng = box.west + rand() * (box.east - box.west);
        if (!inRing(lat, lng, district.ring)) continue;
        own.push(addPoint(districtPlaceId(district), lat, lng));
        break;
      }
    }
    if (own.length === 0) return;
    districtPlaces.push({
      id: districtPlaceId(district),
      name: `${district.name} дүүрэг`,
      kind: "district",
      parentId: CAPITAL_ID,
      anchor: { lat: district.label.lat, lng: district.label.lng },
      count: own.length,
      bounds: pointsBounds(own),
    });
  });
  places.push(...districtPlaces);

  // Нийслэл: дүүргүүдийн нийлбэр.
  if (districtPlaces.length > 0) {
    const capital = AIMAG_CENTERS.find((c) => c.id === CAPITAL_ID);
    if (capital) {
      places.push({
        id: CAPITAL_ID,
        name: "Нийслэл",
        kind: "capital",
        parentId: null,
        anchor: { lat: capital.lat, lng: capital.lng },
        count: districtPlaces.reduce((sum, p) => sum + p.count, 0),
        bounds: unionBounds(districtPlaces.map((p) => p.bounds)),
      });
    }
  }

  return { places, points };
}

const generated = generateFictionalPoints(FICTIONAL_SEED);
export const FICTIONAL_PLACES: readonly FictionalPlace[] = generated.places;
export const FICTIONAL_POINTS: readonly FictionalPoint[] = generated.points;
