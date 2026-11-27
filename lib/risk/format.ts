// Огноо, тоог детерминистикаар форматлана (server ба client ижил гаралттай байх ёстой).

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** "2026-11-19" → "2026.11.19". Буруу формат бол "—". */
export function formatDate(iso: string): string {
  const m = ISO_DATE.exec(iso);
  return m ? `${m[1]}.${m[2]}.${m[3]}` : "—";
}

export function formatCount(n: number): string {
  return n.toLocaleString("en-US");
}

export function formatCoordinate(n: number): string {
  return n.toFixed(5);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}
