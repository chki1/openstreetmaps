import { LEVEL_COLORS, LEVEL_LABELS, STATUS_LABELS } from "../../lib/risk/labels";
import type { RiskLevel, RiskStatus } from "../../lib/risk/types";

// Түвшин ба статусын индикатор. Бүх газар (карт, хүснэгт, газрын зураг) ижил харагдана.

export function LevelBadge({ level }: { level: RiskLevel }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm text-ink">
      <span
        aria-hidden="true"
        className="inline-block h-2.5 w-2.5 rounded-full ring-2 ring-surface"
        style={{ backgroundColor: LEVEL_COLORS[level] }}
      />
      {LEVEL_LABELS[level]}
    </span>
  );
}

/** Статусын өнгө (явцын шугам, тэмдэглэгээнд). */
export const STATUS_DOT: Record<RiskStatus, string> = {
  registered: "#8e8e93",
  assigned: "#af52de",
  investigating: "#ff9500",
  resolved: "#34c759",
};

const STATUS_STYLES: Record<RiskStatus, string> = {
  registered: "bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-200",
  assigned: "bg-purple-100/80 text-purple-800 dark:bg-purple-950 dark:text-purple-200",
  investigating: "bg-orange-100/80 text-orange-900 dark:bg-orange-950 dark:text-orange-200",
  resolved: "bg-green-100/80 text-green-800 dark:bg-green-950 dark:text-green-200",
};

export function StatusBadge({ status }: { status: RiskStatus }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full py-0.5 pr-2.5 pl-2 text-xs font-medium ${STATUS_STYLES[status]}`}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: STATUS_DOT[status] }} />
      {STATUS_LABELS[status]}
    </span>
  );
}
