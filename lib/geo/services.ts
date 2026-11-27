// Хөтөч талаас дуудагдах гадаад үйлчилгээнүүд. API түлхүүр шаарддаггүй; what3words-ийн түлхүүр
// серверт хадгалагдах тул /api/w3w-ээр дамжина.
//
//  - Photon (photon.komoot.io): бичих зуур санал болгох хайлт, OSM өгөгдөл.
//  - Nominatim (OSM): координатаас хаяг. Usage policy: секундэд 1-ээс ихгүй хүсэлт.
//  - Open-Meteo: өндөршил, одоогийн цаг агаар.

import { isInMongolia, MONGOLIA_BBOX, type LatLng } from "./mongolia";
import { cleanName } from "./util";

// --- Туслах шалгалтууд (гадаад JSON-д итгэхгүй) ---

type Json = Record<string, unknown>;

function asObject(v: unknown): Json | null {
  return v !== null && typeof v === "object" && !Array.isArray(v) ? (v as Json) : null;
}

function asText(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

function asName(v: unknown): string | null {
  const s = asText(v);
  return s ? cleanName(s) || null : null;
}

function asNumber(v: unknown): number | null {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
}

function unique(values: (string | null)[]): string[] {
  const out: string[] = [];
  for (const v of values) if (v && !out.includes(v)) out.push(v);
  return out;
}

function abortable(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason);
    const t = setTimeout(resolve, ms);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(t);
        reject(signal.reason);
      },
      { once: true },
    );
  });
}

// --- Газрын хайлт (Photon) ---

export type PlaceKind = "settlement" | "street" | "poi";

export type PlaceHit = {
  id: string;
  name: string;
  detail: string;
  lat: number;
  lng: number;
  kind: PlaceKind;
};

const PHOTON = "https://photon.komoot.io/api/";

function placeKind(osmKey: string | null): PlaceKind {
  if (osmKey === "place" || osmKey === "boundary") return "settlement";
  if (osmKey === "highway") return "street";
  return "poi";
}

export function parsePhoton(raw: unknown): PlaceHit[] {
  const features = asObject(raw)?.features;
  if (!Array.isArray(features)) return [];
  const out: PlaceHit[] = [];
  const seen = new Set<string>();
  for (const f of features) {
    const feature = asObject(f);
    const props = asObject(feature?.properties);
    const coords = asObject(feature?.geometry)?.coordinates;
    if (!props || !Array.isArray(coords)) continue;
    const lng = asNumber(coords[0]);
    const lat = asNumber(coords[1]);
    if (lat === null || lng === null) continue;
    // bbox нь тэгш өнцөгт тул хөрш орны цэгүүдийг хасна.
    if (props.countrycode !== "MN" || !isInMongolia(lat, lng, 2)) continue;

    const street = asName(props.street);
    const house = asText(props.housenumber);
    const streetLine = street ? unique([street, house]).join(" ") : null;
    const name = asName(props.name) ?? streetLine;
    if (!name) continue;

    const detail = unique([
      streetLine && streetLine !== name ? streetLine : null,
      asName(props.district),
      asName(props.city),
      asName(props.county),
      asName(props.state),
    ])
      .filter((part) => part !== name)
      .join(", ");

    const key = `${name}|${lat.toFixed(3)}|${lng.toFixed(3)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      id: `${asText(props.osm_type) ?? ""}${asNumber(props.osm_id) ?? key}`,
      name,
      detail,
      lat,
      lng,
      kind: placeKind(asText(props.osm_key)),
    });
  }
  return out;
}

/** Бичих зуур санал болгох газрууд, зөвхөн Монгол Улсын нутгаас. */
export async function suggestPlaces(query: string, focus: LatLng | null, signal: AbortSignal): Promise<PlaceHit[]> {
  const b = MONGOLIA_BBOX;
  const params = new URLSearchParams({ q: query, limit: "12", bbox: `${b.west},${b.south},${b.east},${b.north}` });
  if (focus) {
    params.set("lat", focus.lat.toFixed(4));
    params.set("lon", focus.lng.toFixed(4));
  }
  const res = await fetch(`${PHOTON}?${params.toString()}`, { signal, headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`Photon ${res.status}`);
  return parsePhoton(await res.json()).slice(0, 7);
}

// --- Координатаас хаяг (Nominatim reverse) ---

export type PlaceInfo = {
  /** Тухайн цэгийн нэр (барилга, гудамж, газар). */
  name: string | null;
  /** Бүтэн хаяг, улсын нэргүй. */
  label: string | null;
  province: string | null;
  district: string | null;
  subdistrict: string | null;
};

const NOMINATIM = "https://nominatim.openstreetmap.org";
const NOMINATIM_GAP_MS = 1100;
let nominatimQueue: Promise<void> = Promise.resolve();
let nominatimLastAt = 0;

/**
 * Nominatim-ийн хүсэлтүүдийг дараалалд оруулж, хооронд нь дор хаяж 1.1 секунд зай гаргана (usage policy).
 * Цуцлагдсан хүсэлт (жишээ нь хэрэглэгч дараалан дарсан) дараалал саатуулахгүй, эрх зарцуулахгүй.
 */
function nominatimTurn(signal: AbortSignal): Promise<void> {
  const turn = nominatimQueue.then(async () => {
    if (signal.aborted) return;
    const wait = Math.max(0, nominatimLastAt + NOMINATIM_GAP_MS - Date.now());
    if (wait > 0) await abortable(wait, signal).catch(() => undefined);
    if (!signal.aborted) nominatimLastAt = Date.now();
  });
  nominatimQueue = turn.catch(() => undefined);
  return turn.then(() => {
    if (signal.aborted) throw signal.reason;
  });
}

export function parseReverse(raw: unknown): PlaceInfo {
  const r = asObject(raw);
  const a = asObject(r?.address) ?? {};
  const pick = (...keys: string[]) => {
    for (const k of keys) {
      const v = asName(a[k]);
      if (v) return v;
    }
    return null;
  };
  const province = pick("state", "province", "region", "city");
  const district = pick("county", "city_district", "municipality", "district", "town");
  const subdistrict = pick("suburb", "quarter", "neighbourhood", "village", "hamlet", "residential");
  const road = pick("road", "pedestrian", "footway", "path");
  const house = asText(a.house_number);

  const label =
    asName(r?.display_name)
      ?.split(",")
      .map((s) => s.trim())
      .filter((s) => s && !/^(монгол улс|mongolia)$/i.test(s) && !/^\d{5,6}$/.test(s))
      .join(", ") || null;

  return {
    name: asName(r?.name) ?? (road ? unique([road, house]).join(" ") : null),
    label,
    province,
    district: district !== province ? district : null,
    subdistrict: subdistrict !== district ? subdistrict : null,
  };
}

export async function reversePlace(lat: number, lng: number, signal: AbortSignal): Promise<PlaceInfo> {
  await nominatimTurn(signal);
  const params = new URLSearchParams({
    format: "jsonv2",
    lat: lat.toFixed(6),
    lon: lng.toFixed(6),
    zoom: "18",
    addressdetails: "1",
    "accept-language": "mn",
  });
  const res = await fetch(`${NOMINATIM}/reverse?${params.toString()}`, { signal, headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`Nominatim ${res.status}`);
  return parseReverse(await res.json());
}

// --- Өндөршил, цаг агаар (Open-Meteo) ---

export type Conditions = {
  elevationM: number | null;
  temperatureC: number | null;
  windMs: number | null;
  precipitationMm: number | null;
  weatherCode: number | null;
};

export async function fetchConditions(lat: number, lng: number, signal: AbortSignal): Promise<Conditions> {
  const params = new URLSearchParams({
    latitude: lat.toFixed(4),
    longitude: lng.toFixed(4),
    current: "temperature_2m,wind_speed_10m,precipitation,weather_code",
    wind_speed_unit: "ms",
    timezone: "auto",
  });
  const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params.toString()}`, { signal });
  if (!res.ok) throw new Error(`Open-Meteo ${res.status}`);
  const body = asObject(await res.json());
  const current = asObject(body?.current);
  return {
    elevationM: asNumber(body?.elevation),
    temperatureC: asNumber(current?.temperature_2m),
    windMs: asNumber(current?.wind_speed_10m),
    precipitationMm: asNumber(current?.precipitation),
    weatherCode: asNumber(current?.weather_code),
  };
}

/** WMO цаг агаарын кодыг монгол тайлбар болгоно. */
export function weatherLabel(code: number | null): string {
  if (code === null) return "Тодорхойгүй";
  if (code === 0) return "Цэлмэг";
  if (code === 1) return "Ихэвчлэн цэлмэг";
  if (code === 2) return "Багавтар үүлтэй";
  if (code === 3) return "Үүлэрхэг";
  if (code === 45 || code === 48) return "Манантай";
  if (code >= 51 && code <= 55) return "Шиврээ бороо";
  if (code === 56 || code === 57) return "Хүйтэн шиврээ";
  if (code >= 61 && code <= 65) return "Бороо";
  if (code === 66 || code === 67) return "Хүйтэн бороо";
  if (code >= 71 && code <= 75) return "Цас";
  if (code === 77) return "Цасан ширхэг";
  if (code >= 80 && code <= 82) return "Аадар бороо";
  if (code === 85 || code === 86) return "Аадар цас";
  if (code === 95) return "Аянга цахилгаантай";
  if (code === 96 || code === 99) return "Мөндөртэй аянга";
  return "Тодорхойгүй";
}

// --- what3words (/api/w3w-ээр дамжина) ---

export type W3WFailure = { ok: false; code: string; message: string };
export type W3WAddress = { ok: true; words: string; nearestPlace: string | null };
export type W3WPoint = { ok: true; words: string; nearestPlace: string | null; lat: number; lng: number };
export type W3WSuggestion = { words: string; nearestPlace: string | null };

async function w3wRequest(params: URLSearchParams, signal: AbortSignal): Promise<{ ok: true; body: Json } | W3WFailure> {
  let res: Response;
  try {
    res = await fetch(`/api/w3w?${params.toString()}`, { signal });
  } catch (err) {
    if (signal.aborted) throw err;
    return { ok: false, code: "Network", message: "what3words үйлчилгээнд холбогдож чадсангүй." };
  }
  const body = asObject(await res.json().catch(() => null));
  const error = asObject(body?.error);
  if (!res.ok || !body || error) {
    return {
      ok: false,
      code: asText(error?.code) ?? "Error",
      message: asText(error?.message) ?? "what3words хүсэлт амжилтгүй боллоо.",
    };
  }
  return { ok: true, body };
}

/** Координатаас 3 үгт хаяг. */
export async function w3wForPoint(lat: number, lng: number, signal: AbortSignal): Promise<W3WAddress | W3WFailure> {
  const r = await w3wRequest(new URLSearchParams({ lat: lat.toFixed(6), lng: lng.toFixed(6) }), signal);
  if (!r.ok) return r;
  const words = asText(r.body.words);
  if (!words) return { ok: false, code: "Error", message: "what3words хариу буруу байна." };
  return { ok: true, words, nearestPlace: asName(r.body.nearestPlace) };
}

/** 3 үгт хаягаас координат. */
export async function w3wToPoint(words: string, signal: AbortSignal): Promise<W3WPoint | W3WFailure> {
  const r = await w3wRequest(new URLSearchParams({ words }), signal);
  if (!r.ok) return r;
  const lat = asNumber(r.body.lat);
  const lng = asNumber(r.body.lng);
  const resolved = asText(r.body.words);
  if (lat === null || lng === null || !resolved) return { ok: false, code: "Error", message: "what3words хариу буруу байна." };
  return { ok: true, words: resolved, nearestPlace: asName(r.body.nearestPlace), lat, lng };
}

export async function w3wSuggest(
  input: string,
  focus: LatLng | null,
  signal: AbortSignal,
): Promise<{ ok: true; suggestions: W3WSuggestion[] } | W3WFailure> {
  const params = new URLSearchParams({ suggest: input });
  if (focus) {
    params.set("focusLat", focus.lat.toFixed(4));
    params.set("focusLng", focus.lng.toFixed(4));
  }
  const r = await w3wRequest(params, signal);
  if (!r.ok) return r;
  const list = Array.isArray(r.body.suggestions) ? r.body.suggestions : [];
  const suggestions: W3WSuggestion[] = [];
  for (const item of list) {
    const o = asObject(item);
    const words = asText(o?.words);
    if (words) suggestions.push({ words, nearestPlace: asName(o?.nearestPlace) });
  }
  return { ok: true, suggestions };
}
