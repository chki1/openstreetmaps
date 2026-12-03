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

const CAPITAL_ID = "ulaanbaatar";
const MAX_ATTEMPTS = 500;

/** 21 аймаг бүгд, шат бүрт 3–4 аймаг. */
const AIMAG_RANK_PLAN = [0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5];
/** 9 дүүрэг бүгд, талбайгаар нь өсөхөөр. */
const DISTRICT_RANK_PLAN = [0, 1, 1, 2, 2, 3, 3, 4, 4];

/** Аймгийн цэгийг төвөөс тараах радиус (км). */
const DEFAULT_RADIUS_KM = 70;
const RADIUS_KM: Readonly<Record<string, number>> = { orkhon: 12, "darkhan-uul": 22, govisumber: 28 };

// Бодит өгөгдөл (байгууллага, хаяг) суурин газарт төвлөрдөг: цэгүүдийг жигд тараавал ойртуулахад
// бүлэг үүсэхгүй, хоосон тал дунд ганц нэг цэг л харагдана. Тиймээс:
/** Аймгийн цэгийн энэ хувь нь аймгийн төв хотод, COUNTRYSIDE_SHARE нь хөдөө, үлдсэн нь тосгонуудад. */
const TOWN_SHARE = 0.6;
const COUNTRYSIDE_SHARE = 0.1;
/** Тархалт (км, стандарт хазайлт): аймгийн төв хот 3–4 км, тосгон (сумын төв) 1 км орчим. */
const TOWN_SPREAD_KM = 1.2;
const VILLAGE_SPREAD_KM = 0.45;
/** Тосгон аймгийн төвөөс радиусын энэ хувиас хол байна. */
const VILLAGE_MIN_DISTANCE = 0.35;
/** Дүүргийн цэгүүд хэдэн хороололд (төвлөрөл) бөөгнөрөх ба тус бүрийн тархалт; үлдсэн хувь нь жигд. */
const HOTSPOT_SPREAD_KM = 0.6;
const DISTRICT_SCATTER_SHARE = 0.15;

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

/** Стандарт хэвийн тархалттай тоо (Box–Muller). */
function gaussian(rand: Random): number {
  return Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
}

function offsetKm(from: LatLng, eastKm: number, northKm: number): LatLng {
  const kmPerLng = 111.32 * Math.cos((from.lat * Math.PI) / 180);
  return { lat: from.lat + northKm / 110.57, lng: from.lng + eastKm / kmPerLng };
}

/** Төвийг тойрсон хэвийн тархалттай цэг (суурин газрын байшин, байгууллага). */
function around(center: LatLng, spreadKm: number, rand: Random): LatLng {
  return offsetKm(center, gaussian(rand) * spreadKm, gaussian(rand) * spreadKm);
}

/** Төвөөс minKm..maxKm зайтай цагирагт талбайгаараа жигд цэг. */
function inAnnulus(center: LatLng, minKm: number, maxKm: number, rand: Random): LatLng {
  const dist = Math.sqrt(minKm ** 2 + rand() * (maxKm ** 2 - minKm ** 2));
  const angle = rand() * 2 * Math.PI;
  return offsetKm(center, dist * Math.cos(angle), dist * Math.sin(angle));
}

/** Нөхцөл хангасан цэг олтол дахин үүсгэнэ; олдохгүй бол null. */
function sample(make: () => LatLng, valid: (p: LatLng) => boolean): LatLng | null {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const p = make();
    if (valid(p)) return p;
  }
  return null;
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

  // Аймгууд: нийслэлээс бусад 21 аймаг бүгд, шатыг санамсаргүй ононо.
  const aimags = AIMAG_CENTERS.filter((c) => c.id !== CAPITAL_ID);
  const aimagPlan = shuffle(AIMAG_RANK_PLAN, rand);

  aimags.forEach((center, i) => {
    const target = countForStep(aimagPlan[i], rand);
    const radius = RADIUS_KM[center.id] ?? DEFAULT_RADIUS_KM;
    const town: LatLng = { lat: center.lat, lng: center.lng };
    // Монголд, нийслэлээс гадна, өөрийн аймгийн төвд хамгийн ойр.
    const valid = (p: LatLng) =>
      isInMongolia(p.lat, p.lng, 0) && !insideAnyDistrict(p.lat, p.lng) && nearestCenterId(p.lat, p.lng) === center.id;

    // Тосгонууд (сумын төв маягийн): цэг ихтэй аймагт олон.
    const villages: LatLng[] = [];
    const villageCount = Math.min(4, 1 + Math.floor(target / 30));
    for (let v = 0; v < villageCount; v++) {
      const spot = sample(() => inAnnulus(town, radius * VILLAGE_MIN_DISTANCE, radius, rand), valid);
      if (spot) villages.push(spot);
    }

    const own: FictionalPoint[] = [];
    for (let k = 0; k < target; k++) {
      const roll = rand();
      let make: () => LatLng;
      if (roll >= 1 - COUNTRYSIDE_SHARE) make = () => inAnnulus(town, 0, radius, rand);
      else if (roll < TOWN_SHARE || villages.length === 0) make = () => around(town, TOWN_SPREAD_KM, rand);
      else {
        const village = villages[Math.floor(rand() * villages.length)];
        make = () => around(village, VILLAGE_SPREAD_KM, rand);
      }
      const spot = sample(make, valid);
      if (spot) own.push(addPoint(center.id, spot.lat, spot.lng));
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

  // Дүүргүүд: 9 дүүрэг бүгд, талбайгаар нь өсөхөөр шатанд оноож, жижиг дүүрэг бага шат авна.
  const districts: UbDistrict[] = UB_DISTRICTS.slice().sort((a, b) => ringAreaKm2(a.ring) - ringAreaKm2(b.ring));
  const districtPlaces: FictionalPlace[] = [];

  districts.forEach((district, i) => {
    const target = countForStep(DISTRICT_RANK_PLAN[i], rand);
    const box = ringBounds(district.ring);
    const inside = (p: LatLng) => inRing(p.lat, p.lng, district.ring);
    const anywhere = (): LatLng => ({
      lat: box.south + rand() * (box.north - box.south),
      lng: box.west + rand() * (box.east - box.west),
    });

    // Хороолол (цэгийн төвлөрөл): эхнийх нь дүүргийн нэрийн цэг (ихэвчлэн суурьшсан хэсэг), бусад нь санамсаргүй.
    const hotspots: LatLng[] = [{ lat: district.label.lat, lng: district.label.lng }];
    const hotspotCount = Math.min(4, 1 + Math.floor(target / 20));
    while (hotspots.length < hotspotCount) {
      const spot = sample(anywhere, inside);
      if (!spot) break;
      hotspots.push(spot);
    }

    const own: FictionalPoint[] = [];
    for (let k = 0; k < target; k++) {
      let make: () => LatLng = anywhere;
      if (rand() >= DISTRICT_SCATTER_SHARE) {
        const hotspot = hotspots[Math.floor(rand() * hotspots.length)];
        make = () => around(hotspot, HOTSPOT_SPREAD_KM, rand);
      }
      const spot = sample(make, inside);
      if (spot) own.push(addPoint(districtPlaceId(district), spot.lat, spot.lng));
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
