import * as L from "leaflet";
import { LEVEL_COLORS } from "../../lib/risk/labels";
import type { RiskRecord } from "../../lib/risk/types";
import { CATEGORY_SHAPES } from "../risk/CategoryGlyph";

const riskIconCache = new Map<string, L.DivIcon>();

// Дүрс нь төрлийг, өнгө нь түвшинг илэрхийлнэ.
export function riskIcon(record: Pick<RiskRecord, "category" | "level">): L.DivIcon {
  const key = `${record.category}:${record.level}`;
  const cached = riskIconCache.get(key);
  if (cached) return cached;
  const color = LEVEL_COLORS[record.level];
  const icon = L.divIcon({
    className: "osm-risk-icon",
    html: `<svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true" fill="${color}" stroke="#ffffff" stroke-width="2">${CATEGORY_SHAPES[record.category]}</svg>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });
  riskIconCache.set(key, icon);
  return icon;
}
