import Link from "next/link";
import type { CSSProperties } from "react";
import { CategoryGlyph } from "../components/risk/CategoryGlyph";
import { LevelBadge } from "../components/risk/badges";
import { IconMap, IconPlus, IconSearch } from "../components/ui/icons";
import { Card, EmptyState, SectionTitle, buttonClass } from "../components/ui/ui";
import { getRiskRecords } from "../lib/risk/records";
import {
  computeStats,
  countByCategory,
  countByProvince,
  recentRecords,
  type Distribution,
} from "../lib/risk/query";
import { formatCount, formatDate } from "../lib/risk/format";
import { LEVEL_COLORS, LEVEL_LABELS } from "../lib/risk/labels";
import { RISK_LEVELS, type RiskCategory } from "../lib/risk/types";

export const metadata = { title: "Нүүр хуудас" };

const HERO_PRIMARY =
  "inline-flex h-12 items-center justify-center gap-2 rounded-full bg-white px-6 text-[15px] font-semibold text-night transition-colors hover:bg-white/85";
const HERO_SECONDARY =
  "inline-flex h-12 items-center justify-center gap-2 rounded-full border border-white/30 px-6 text-[15px] font-medium text-white transition-colors hover:border-white/60 hover:bg-white/5";

export default function HomePage() {
  const records = getRiskRecords();
  const stats = computeStats(records);
  const byCategory = countByCategory(records);

  return (
    <main className="flex flex-col">
      <Hero byCategory={byCategory} />

      <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-4 py-10 sm:gap-12 sm:px-6 sm:py-14">
        {records.length === 0 ? (
          <EmptyState
            title="Эрсдэлийн бүртгэл хоосон байна"
            action={
              <>
                <Link href="/report" className={buttonClass("primary")}>
                  <IconPlus size={18} />
                  Эрсдэл мэдээлэх
                </Link>
                <Link href="/map" className={buttonClass("secondary")}>
                  Газрын зураг нээх
                </Link>
              </>
            }
          >
            Энэ системд одоогоор бодит эрсдэлийн бүртгэл холбогдоогүй байна. Өгөгдлийн сан холбогдмогц
            статистик, хуваарилалт, сүүлийн бүртгэлүүд энд автоматаар гарна.
          </EmptyState>
        ) : (
          <>
            <div className="grid gap-6 lg:grid-cols-2">
              <DistributionList
                title="Эрсдлийн төрлөөр"
                rows={byCategory}
                total={stats.total}
                hrefFor={(key) => `/risks?category=${key}`}
              />
              <DistributionList
                title="Аймаг / нийслэлээр"
                rows={countByProvince(records)}
                total={stats.total}
                hrefFor={(key) => `/risks?province=${encodeURIComponent(key)}`}
              />
            </div>
            <RecentList records={recentRecords(records)} />
          </>
        )}
      </div>
    </main>
  );
}

// --- Дээд хэсэг: гарчиг ба газрын зургийн тэмдэглэгээ ---

function Hero({ byCategory }: { byCategory: Distribution }) {
  return (
    <section className="relative isolate overflow-hidden border-b border-line bg-night text-white">
      <div className="graticule absolute inset-0 -z-10" aria-hidden="true" />
      <div className="mx-auto grid max-w-6xl gap-10 px-4 pt-12 pb-14 sm:px-6 sm:pt-16 sm:pb-20 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-center lg:gap-14">
        <div className="min-w-0">
          <h1 className="font-display text-[clamp(2rem,5vw,3.25rem)] leading-[1.08] font-medium tracking-[-0.015em] text-balance">
            Эрсдэлийг газрын зураг дээр бүртгэж, хянана
          </h1>
          <p className="mt-5 max-w-[50ch] text-[17px] leading-relaxed text-white/75">
            Үер, газар хөдлөлт, түймэр зэрэг байгалийн болон орчны эрсдэлийг байршилтай нь мэдээлж,
            газрын зураг дээр нэг дороос харна.
          </p>
          {/* GET форм: JavaScript-гүй ч ажиллана. Газрын зураг хайлтын саналтайгаар нээгдэнэ. */}
          <form action="/map" method="get" role="search" className="mt-8 max-w-xl">
            <label htmlFor="hero-search" className="sr-only">
              Газар, хаяг эсвэл what3words хаяг хайх
            </label>
            <div className="flex items-center gap-2 rounded-full bg-white p-1.5 pl-5 shadow-[0_20px_50px_-20px_rgb(0_0_0/0.6)] ring-1 ring-white/20 focus-within:ring-4 focus-within:ring-white/30">
              <IconSearch size={20} className="shrink-0 text-night/50" />
              <input
                id="hero-search"
                name="q"
                type="search"
                required
                maxLength={200}
                autoComplete="off"
                enterKeyHint="search"
                placeholder="Газар, хаяг эсвэл ///3.үгт.хаяг"
                className="h-11 min-w-0 flex-1 bg-transparent text-base text-night placeholder:text-night/45 focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex h-11 shrink-0 items-center rounded-full bg-night px-5 text-[15px] font-semibold text-white transition-colors hover:bg-night/85"
              >
                Хайх
              </button>
            </div>
          </form>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <Link href="/map" className={HERO_PRIMARY}>
              <IconMap size={18} />
              Газрын зураг нээх
            </Link>
            <Link href="/report" className={HERO_SECONDARY}>
              <IconPlus size={18} />
              Эрсдэл мэдээлэх
            </Link>
          </div>
        </div>

        <MapKey rows={byCategory} />
      </div>
    </section>
  );
}

function MapKey({ rows }: { rows: Distribution }) {
  return (
    <figure className="min-w-0 rounded-2xl border border-white/12 bg-white/3.5 p-4 backdrop-blur-[2px] sm:p-5">
      <figcaption className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-1">
        <span className="text-[15px] font-semibold">Газрын зургийн тэмдэглэгээ</span>
        <span className="text-[13px] text-white/60">Дүрс нь төрөл, өнгө нь түвшин</span>
      </figcaption>
      <ul className="grid gap-x-3 sm:grid-cols-2">
        {rows.map((row, i) => (
          <li key={row.key} className="key-in" style={{ "--i": i } as CSSProperties}>
            <Link
              href={`/risks?category=${row.key}`}
              className="group flex items-center gap-3 rounded-xl px-1 py-2.5 transition-colors hover:bg-white/6"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-white/7 ring-1 ring-white/10">
                <CategoryGlyph category={row.key as RiskCategory} size={18} color="#e8f0f7" />
              </span>
              <span className="min-w-0 flex-1 text-[14px] leading-snug text-white/90 group-hover:text-white">
                {row.label}
              </span>
              <span className="text-[13px] tabular-nums text-white/55">{formatCount(row.count)}</span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/10 px-1 pt-4 text-[13px] text-white/75">
        {RISK_LEVELS.map((l) => (
          <span key={l} className="inline-flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: LEVEL_COLORS[l] }} aria-hidden="true" />
            {LEVEL_LABELS[l]} түвшин
          </span>
        ))}
      </div>
    </figure>
  );
}

function DistributionList({
  title,
  rows,
  total,
  hrefFor,
}: {
  title: string;
  rows: Distribution;
  total: number;
  hrefFor: (key: string) => string;
}) {
  const visible = rows.filter((r) => r.count > 0);
  return (
    <Card>
      <div className="mb-5">
        <SectionTitle>{title}</SectionTitle>
      </div>
      {visible.length === 0 ? (
        <p className="text-sm text-muted">Мэдээлэл алга.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {visible.map((row) => {
            const pct = total > 0 ? Math.round((row.count / total) * 100) : 0;
            return (
              <li key={row.key}>
                <Link href={hrefFor(row.key)} className="group block rounded-md">
                  <div className="mb-1.5 flex justify-between gap-3 text-[15px]">
                    <span className="text-ink group-hover:underline">{row.label}</span>
                    <span className="tabular-nums text-muted">
                      {formatCount(row.count)} <span className="text-muted/70">({pct}%)</span>
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-sunken ring-1 ring-line ring-inset" aria-hidden="true">
                    <div className="h-2 rounded-full bg-accent" style={{ width: `${pct}%` }} />
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

function RecentList({ records }: { records: ReturnType<typeof recentRecords> }) {
  return (
    <Card>
      <div className="mb-2 flex items-center justify-between gap-4">
        <SectionTitle>Сүүлийн бүртгэлүүд</SectionTitle>
        <Link href="/risks" className="text-sm font-medium text-accent hover:underline">
          Бүгдийг харах
        </Link>
      </div>
      <ul className="divide-y divide-line">
        {records.map((r) => (
          <li key={r.id} className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <Link href={`/risks/${encodeURIComponent(r.id)}`} className="group flex min-w-0 items-center gap-3">
              <CategoryGlyph category={r.category} size={18} color={LEVEL_COLORS[r.level]} />
              <span className="min-w-0">
                <span className="block truncate text-[15px] font-medium text-ink group-hover:underline">{r.title}</span>
                <span className="text-[13px] tabular-nums text-muted">
                  {r.id}, {formatDate(r.reportedAt)}
                </span>
              </span>
            </Link>
            <div className="flex shrink-0 items-center gap-3 pl-7.5 sm:pl-0">
              <LevelBadge level={r.level} />
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
