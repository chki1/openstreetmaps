import type { LatLng } from "./mongolia";

// Монгол бичгийн (ᠮᠣᠩᠭᠣᠯ) тэмдэгтүүд: OSM-ийн нэрэнд кирилл нэрийн ард хамт бичигддэг.
const MONGOL_SCRIPT = /[᠀-᢯ ]+/g;

/** OSM нэрээс монгол бичгийг хасаж, илүүдэл зайг цэвэрлэнэ. "Дархан ᠳᠠᠷᠬᠠᠨ" → "Дархан". */
export function cleanName(value: string): string {
  return value.replace(MONGOL_SCRIPT, " ").replace(/\s+,/g, ",").replace(/\s{2,}/g, " ").trim();
}

/** Хоёр цэгийн хоорондох зай (км), бөмбөрцгийн томьёогоор. */
export function haversineKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function formatDistance(km: number): string {
  if (km < 1) return `${Math.max(10, Math.round((km * 1000) / 10) * 10)} м`;
  if (km < 10) return `${km.toFixed(1)} км`;
  return `${Math.round(km).toLocaleString("en-US")} км`;
}

export function formatLatLng(lat: number, lng: number): string {
  return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
}

/** Градус-минут-секунд хэлбэр: 47°55′06″ хойд, 106°55′04″ зүүн. */
export function formatDms(lat: number, lng: number): string {
  const part = (v: number) => {
    const abs = Math.abs(v);
    const d = Math.floor(abs);
    const mFloat = (abs - d) * 60;
    const m = Math.floor(mFloat);
    const s = Math.round((mFloat - m) * 60);
    const [mm, ss] = s === 60 ? [m + 1, 0] : [m, s];
    return `${d}°${String(mm).padStart(2, "0")}′${String(ss).padStart(2, "0")}″`;
  };
  return `${part(lat)} ${lat >= 0 ? "хойд" : "өмнөд"}, ${part(lng)} ${lng >= 0 ? "зүүн" : "баруун"}`;
}
