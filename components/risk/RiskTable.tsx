import Link from "next/link";
import { CATEGORY_LABELS, LEVEL_COLORS } from "../../lib/risk/labels";
import { formatDate } from "../../lib/risk/format";
import { filtersToQuery, type Page, type RiskFilters, type RiskSort } from "../../lib/risk/query";
import type { RiskRecord } from "../../lib/risk/types";
import { buttonClass } from "../ui/ui";
import { CategoryGlyph } from "./CategoryGlyph";
import { LevelBadge, StatusBadge } from "./badges";

// Том дэлгэцэнд хүснэгт, гар утсанд карт жагсаалт. Мөр бүр дэлгэрэнгүй болон газрын зурагтай холбогдоно.
export function RiskTable({ page }: { page: Page<RiskRecord> }) {
  return (
    <>
      <div className="hidden overflow-x-auto rounded-2xl border border-line bg-surface md:block">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead className="border-b border-line bg-sunken/60 text-[13px] text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">Дугаар</th>
              <th scope="col" className="px-4 py-3 font-medium">Гарчиг</th>
              <th scope="col" className="px-4 py-3 font-medium">Төрөл</th>
              <th scope="col" className="px-4 py-3 font-medium">Захиргаа</th>
              <th scope="col" className="px-4 py-3 font-medium">Түвшин</th>
              <th scope="col" className="px-4 py-3 font-medium">Статус</th>
              <th scope="col" className="px-4 py-3 font-medium">Бүртгэсэн</th>
              <th scope="col" className="px-4 py-3 font-medium">
                <span className="sr-only">Үйлдэл</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {page.items.map((r) => (
              <tr key={r.id} className="transition-colors hover:bg-sunken/70">
                <td className="whitespace-nowrap px-4 py-3.5 text-[13px] tabular-nums text-muted">{r.id}</td>
                <td className="px-4 py-3.5">
                  <Link href={`/risks/${encodeURIComponent(r.id)}`} className="font-medium text-ink hover:underline">
                    {r.title}
                  </Link>
                  {r.lifeThreat && <LifeThreatTag />}
                </td>
                <td className="px-4 py-3.5 text-ink/85">
                  <span className="inline-flex items-center gap-2">
                    <CategoryGlyph category={r.category} size={14} color={LEVEL_COLORS[r.level]} />
                    {CATEGORY_LABELS[r.category]}
                  </span>
                </td>
                <td className="px-4 py-3.5 text-ink/85">
                  {r.province}, {r.district}
                </td>
                <td className="px-4 py-3.5">
                  <LevelBadge level={r.level} />
                </td>
                <td className="px-4 py-3.5">
                  <StatusBadge status={r.status} />
                </td>
                <td className="whitespace-nowrap px-4 py-3.5 tabular-nums text-muted">{formatDate(r.reportedAt)}</td>
                <td className="whitespace-nowrap px-4 py-3.5 text-right">
                  <Link
                    href={`/map?risk=${encodeURIComponent(r.id)}`}
                    className="text-sm font-medium text-accent hover:underline"
                    aria-label={`${r.id} бүртгэлийг газрын зураг дээр харах`}
                  >
                    Зураг дээр
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="flex flex-col gap-3 md:hidden">
        {page.items.map((r) => (
          <li key={r.id} className="rounded-2xl border border-line bg-surface p-4">
            <div className="flex items-start gap-3">
              <CategoryGlyph category={r.category} size={18} color={LEVEL_COLORS[r.level]} className="mt-0.5" />
              <div className="min-w-0 flex-1">
                <Link
                  href={`/risks/${encodeURIComponent(r.id)}`}
                  className="block text-[15px] leading-snug font-semibold text-ink hover:underline"
                >
                  {r.title}
                </Link>
                {r.lifeThreat && <LifeThreatTag />}
                <p className="mt-1 text-[13px] text-muted">
                  {CATEGORY_LABELS[r.category]}, {r.province}
                </p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 pl-7.5">
              <LevelBadge level={r.level} />
              <StatusBadge status={r.status} />
              <span className="text-[13px] tabular-nums text-muted">{formatDate(r.reportedAt)}</span>
            </div>
            <div className="mt-3 flex items-center justify-between gap-3 border-t border-line pt-3 pl-7.5 text-[13px]">
              <span className="tabular-nums text-muted">{r.id}</span>
              <Link href={`/map?risk=${encodeURIComponent(r.id)}`} className="font-medium text-accent hover:underline">
                Зураг дээр харах
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

function LifeThreatTag() {
  return (
    <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-danger-soft px-2 py-0.5 text-[11px] font-semibold text-danger">
      Амь насанд аюултай
    </span>
  );
}

export function RiskPagination({
  page,
  filters,
  sort,
}: {
  page: Page<unknown>;
  filters: RiskFilters;
  sort: RiskSort;
}) {
  if (page.pageCount <= 1) return null;
  const hrefFor = (n: number) => {
    const q = filtersToQuery(filters, sort);
    if (n > 1) q.set("page", String(n));
    const s = q.toString();
    return s ? `/risks?${s}` : "/risks";
  };
  const disabled = "inline-flex h-9 items-center rounded-full px-4 text-sm text-muted/60";
  return (
    <nav aria-label="Хуудаслалт" className="flex flex-wrap items-center justify-between gap-3 text-sm">
      <span className="tabular-nums text-muted">
        {page.page} / {page.pageCount} хуудас, нийт {page.total}
      </span>
      <div className="flex gap-2">
        {page.page > 1 ? (
          <Link href={hrefFor(page.page - 1)} className={buttonClass("secondary", "sm")} rel="prev">
            Өмнөх
          </Link>
        ) : (
          <span className={disabled}>Өмнөх</span>
        )}
        {page.page < page.pageCount ? (
          <Link href={hrefFor(page.page + 1)} className={buttonClass("secondary", "sm")} rel="next">
            Дараагийн
          </Link>
        ) : (
          <span className={disabled}>Дараагийн</span>
        )}
      </div>
    </nav>
  );
}
