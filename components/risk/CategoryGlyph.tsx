import type { RiskCategory } from "../../lib/risk/types";

// Эрсдлийн төрөл бүр өөр дүрстэй: ● үер, ■ газар хөдлөлт, ▲ хөрс, ◆ бохирдол, ⬟ түймэр,
// ⬢ замын осол, ✚ эрүүл мэнд, ▼ ган, ✶ зуд, ★ шуурга, ◎ малын өвчин, ◓ дэд бүтэц, ⬭ бусад.
// Өнгө нь түвшинг илэрхийлнэ. Leaflet-ээс хамааралгүй тул server component-д ч ашиглаж болно.
export const CATEGORY_SHAPES: Record<RiskCategory, string> = {
  flood: '<circle cx="12" cy="12" r="9"/>',
  earthquake: '<rect x="3" y="3" width="18" height="18" rx="2"/>',
  soil: '<polygon points="12,3 22,21 2,21"/>',
  pollution: '<polygon points="12,2 22,12 12,22 2,12"/>',
  fire: '<polygon points="12,2 22,9 18,21 6,21 2,9"/>',
  traffic: '<polygon points="7,2 17,2 22,12 17,22 7,22 2,12"/>',
  health: '<polygon points="9,2 15,2 15,9 22,9 22,15 15,15 15,22 9,22 9,15 2,15 2,9 9,9"/>',
  drought: '<polygon points="2,3 22,3 12,21"/>',
  dzud: '<polygon points="12,2 14.5,7.67 20.66,7 17,12 20.66,17 14.5,16.33 12,22 9.5,16.33 3.34,17 7,12 3.34,7 9.5,7.67"/>',
  storm: '<polygon points="12,2 14.47,9.1 21.99,9.26 16,13.8 18.17,21 12,16.7 5.83,21 8,13.8 2.01,9.26 9.53,9.1"/>',
  livestock: '<path fill-rule="evenodd" d="M12 3a9 9 0 1 1 0 18a9 9 0 0 1 0-18Zm0 5a4 4 0 1 0 0 8a4 4 0 0 0 0-8Z"/>',
  infrastructure: '<path d="M2 19a10 10 0 0 1 20 0Z"/>',
  other: '<rect x="2" y="7" width="20" height="10" rx="5"/>',
};

export function CategoryGlyph({
  category,
  size = 16,
  color = "currentColor",
  className = "",
}: {
  category: RiskCategory;
  size?: number;
  color?: string;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      className={`shrink-0 ${className}`}
      fill={color}
      // Статик, кодонд бичигдсэн дүрс тул XSS эрсдэлгүй.
      dangerouslySetInnerHTML={{ __html: CATEGORY_SHAPES[category] }}
    />
  );
}
