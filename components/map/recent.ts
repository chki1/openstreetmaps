// Сүүлд хайсан газрууд (зөвхөн энэ хөтөчид хадгалагдана).

export type RecentPlace = { id: string; name: string; detail: string; lat: number; lng: number };

const KEY = "map:recent:v1";
const LIMIT = 6;

function isRecent(v: unknown): v is RecentPlace {
  if (!v || typeof v !== "object") return false;
  const o = v as Record<string, unknown>;
  return (
    typeof o.id === "string" &&
    typeof o.name === "string" &&
    typeof o.detail === "string" &&
    typeof o.lat === "number" &&
    Number.isFinite(o.lat) &&
    typeof o.lng === "number" &&
    Number.isFinite(o.lng)
  );
}

export function readRecent(): RecentPlace[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter(isRecent).slice(0, LIMIT) : [];
  } catch {
    return [];
  }
}

export function writeRecent(list: RecentPlace[]): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list.slice(0, LIMIT)));
  } catch {
    // Хадгалж чадахгүй бол зүгээр л алгасна.
  }
}

export function addRecent(list: RecentPlace[], entry: RecentPlace): RecentPlace[] {
  return [entry, ...list.filter((r) => r.id !== entry.id)].slice(0, LIMIT);
}
