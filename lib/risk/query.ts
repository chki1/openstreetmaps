import { LEVEL_LABELS, CATEGORY_LABELS, STATUS_LABELS } from "./labels";
import {
  RISK_CATEGORIES,
  RISK_LEVELS,
  RISK_ONGOING,
  RISK_STATUSES,
  type RiskCategory,
  type RiskLevel,
  type RiskOngoing,
  type RiskRecord,
  type RiskStatus,
} from "./types";

export const PAGE_SIZE = 20;

export type RiskFilters = {
  q: string;
  category: RiskCategory | null;
  level: RiskLevel | null;
  status: RiskStatus | null;
  province: string | null;
  ongoing: RiskOngoing | null;
  /** Зөвхөн хүний амь насанд аюултай бүртгэлүүд. */
  lifeThreat: boolean;
};

export const EMPTY_FILTERS: RiskFilters = {
  q: "",
  category: null,
  level: null,
  status: null,
  province: null,
  ongoing: null,
  lifeThreat: false,
};

export type RiskSort = "reported_desc" | "reported_asc" | "level_desc" | "affected_desc" | "id_asc";

export const SORT_LABELS: Record<RiskSort, string> = {
  reported_desc: "Бүртгэсэн огноо (шинэ эхэлж)",
  reported_asc: "Бүртгэсэн огноо (хуучин эхэлж)",
  level_desc: "Эрсдэлийн түвшин (өндрөөс)",
  affected_desc: "Өртсөн хүний тоо (ихээс)",
  id_asc: "Дугаар (өсөхөөр)",
};

const LEVEL_RANK: Record<RiskLevel, number> = { low: 0, medium: 1, high: 2 };

// --- Шүүлт, эрэмбэлэлт ---

export function matchesFilters(r: RiskRecord, f: RiskFilters): boolean {
  if (f.category && r.category !== f.category) return false;
  if (f.level && r.level !== f.level) return false;
  if (f.status && r.status !== f.status) return false;
  if (f.province && r.province !== f.province) return false;
  if (f.ongoing && r.ongoing !== f.ongoing) return false;
  if (f.lifeThreat && !r.lifeThreat) return false;
  const q = f.q.trim().toLowerCase();
  if (q) {
    const haystack = [r.id, r.title, r.description, r.district, r.subdistrict, r.province, r.organization, r.actionsTaken ?? ""]
      .join(" ")
      .toLowerCase();
    if (!haystack.includes(q)) return false;
  }
  return true;
}

export function filterRecords(records: RiskRecord[], f: RiskFilters): RiskRecord[] {
  return records.filter((r) => matchesFilters(r, f));
}

export function sortRecords(records: RiskRecord[], sort: RiskSort): RiskRecord[] {
  const copy = [...records];
  switch (sort) {
    case "reported_desc":
      return copy.sort((a, b) => b.reportedAt.localeCompare(a.reportedAt) || a.id.localeCompare(b.id));
    case "reported_asc":
      return copy.sort((a, b) => a.reportedAt.localeCompare(b.reportedAt) || a.id.localeCompare(b.id));
    case "level_desc":
      return copy.sort((a, b) => LEVEL_RANK[b.level] - LEVEL_RANK[a.level] || a.id.localeCompare(b.id));
    case "affected_desc":
      return copy.sort((a, b) => (b.affectedPeople ?? -1) - (a.affectedPeople ?? -1) || a.id.localeCompare(b.id));
    case "id_asc":
      return copy.sort((a, b) => a.id.localeCompare(b.id));
  }
}

export type Page<T> = {
  items: T[];
  page: number;
  pageCount: number;
  total: number;
};

/** Хуудаслалт. Хуудасны дугаарыг хүрээнд нь хязгаарлана. */
export function paginate<T>(items: T[], requestedPage: number, size = PAGE_SIZE): Page<T> {
  const pageCount = Math.max(1, Math.ceil(items.length / size));
  const page = Math.min(Math.max(1, Math.floor(requestedPage) || 1), pageCount);
  const start = (page - 1) * size;
  return { items: items.slice(start, start + size), page, pageCount, total: items.length };
}

// --- Статистик (бүгд бодит бүртгэлээс тооцоологдоно) ---

export type DashboardStats = {
  total: number;
  registered: number;
  assigned: number;
  investigating: number;
  resolved: number;
  highLevel: number;
  /** Хүний амь насанд шууд аюултай. */
  lifeThreat: number;
  /** Нийт өртсөн хүн (мэдэгдэж буй бүртгэлүүдээр). */
  affectedPeople: number;
};

export function computeStats(records: RiskRecord[]): DashboardStats {
  const stats: DashboardStats = {
    total: records.length,
    registered: 0,
    assigned: 0,
    investigating: 0,
    resolved: 0,
    highLevel: 0,
    lifeThreat: 0,
    affectedPeople: 0,
  };
  for (const r of records) {
    stats[r.status] += 1;
    if (r.level === "high") stats.highLevel += 1;
    if (r.lifeThreat) stats.lifeThreat += 1;
    if (r.affectedPeople) stats.affectedPeople += r.affectedPeople;
  }
  return stats;
}

export type Distribution = { key: string; label: string; count: number }[];

export function countByCategory(records: RiskRecord[]): Distribution {
  return RISK_CATEGORIES.map((c) => ({
    key: c,
    label: CATEGORY_LABELS[c],
    count: records.filter((r) => r.category === c).length,
  }));
}

export function countByProvince(records: RiskRecord[]): Distribution {
  const counts = new Map<string, number>();
  for (const r of records) counts.set(r.province, (counts.get(r.province) ?? 0) + 1);
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "mn"))
    .map(([province, count]) => ({ key: province, label: province, count }));
}

export function countByLevel(records: RiskRecord[]): Distribution {
  return RISK_LEVELS.map((l) => ({
    key: l,
    label: LEVEL_LABELS[l],
    count: records.filter((r) => r.level === l).length,
  }));
}

export function countByStatus(records: RiskRecord[]): Distribution {
  return RISK_STATUSES.map((s) => ({
    key: s,
    label: STATUS_LABELS[s],
    count: records.filter((r) => r.status === s).length,
  }));
}

export function recentRecords(records: RiskRecord[], limit = 5): RiskRecord[] {
  return sortRecords(records, "reported_desc").slice(0, limit);
}

// --- URL параметрийг шүүлтийн төрөл болгох ---

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

function pick<T extends string>(v: string | undefined, allowed: readonly T[]): T | null {
  return v && (allowed as readonly string[]).includes(v) ? (v as T) : null;
}

export function parseFilters(
  params: Record<string, string | string[] | undefined>,
): { filters: RiskFilters; sort: RiskSort; page: number } {
  const sortRaw = first(params.sort);
  const sort = (Object.keys(SORT_LABELS) as RiskSort[]).includes(sortRaw as RiskSort)
    ? (sortRaw as RiskSort)
    : "reported_desc";
  const pageNum = Number.parseInt(first(params.page) ?? "1", 10);
  const province = first(params.province)?.trim() || null;
  return {
    filters: {
      q: (first(params.q) ?? "").slice(0, 200),
      category: pick(first(params.category), RISK_CATEGORIES),
      level: pick(first(params.level), RISK_LEVELS),
      status: pick(first(params.status), RISK_STATUSES),
      province,
      ongoing: pick(first(params.ongoing), RISK_ONGOING),
      lifeThreat: first(params.lifeThreat) === "1",
    },
    sort,
    page: Number.isFinite(pageNum) ? pageNum : 1,
  };
}

/** Шүүлтийн параметрээс URL query бүтээнэ (хуудасны дугаарыг хасна). */
export function filtersToQuery(f: RiskFilters, sort: RiskSort): URLSearchParams {
  const p = new URLSearchParams();
  if (f.q) p.set("q", f.q);
  if (f.category) p.set("category", f.category);
  if (f.level) p.set("level", f.level);
  if (f.status) p.set("status", f.status);
  if (f.province) p.set("province", f.province);
  if (f.ongoing) p.set("ongoing", f.ongoing);
  if (f.lifeThreat) p.set("lifeThreat", "1");
  if (sort !== "reported_desc") p.set("sort", sort);
  return p;
}
