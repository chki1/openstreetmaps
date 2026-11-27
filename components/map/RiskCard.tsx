"use client";

import Link from "next/link";
import { useState } from "react";
import { formatLatLng } from "../../lib/geo/util";
import { formatCount, formatDate } from "../../lib/risk/format";
import { CATEGORY_LABELS, EMERGENCY_NUMBERS, LEVEL_COLORS, ONGOING_LABELS, SOURCE_LABELS } from "../../lib/risk/labels";
import type { RiskRecord } from "../../lib/risk/types";
import { CategoryGlyph } from "../risk/CategoryGlyph";
import { LevelBadge, StatusBadge } from "../risk/badges";
import { CopyButton } from "../ui/CopyButton";
import { IconClose, IconDirections, IconInfo, IconShare } from "../ui/icons";

export default function RiskCard({ record, onClose }: { record: RiskRecord; onClose: () => void }) {
  const [note, setNote] = useState<string | null>(null);

  async function share() {
    const url = new URL(`/map?risk=${encodeURIComponent(record.id)}`, window.location.origin).toString();
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: record.title, url });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setNote("Холбоос хуулагдлаа.");
    } catch {
      setNote("Холбоосыг хуулах боломжгүй байна.");
    }
  }

  const rows: [string, string][] = [
    ["Дугаар", record.id],
    ["Захиргаа", [record.province, record.district, record.subdistrict].filter(Boolean).join(", ")],
    ["Явц", ONGOING_LABELS[record.ongoing]],
    ["Тохиолдсон", record.occurredAt ? formatDate(record.occurredAt) : "Тодорхойгүй"],
    [
      "Өртсөн",
      [
        record.affectedPeople !== null ? `${formatCount(record.affectedPeople)} хүн` : null,
        record.affectedAreaHa !== null ? `${formatCount(record.affectedAreaHa)} га` : null,
      ]
        .filter(Boolean)
        .join(", "),
    ],
    ["Бүртгэсэн", formatDate(record.reportedAt)],
    ["Эх сурвалж", SOURCE_LABELS[record.source]],
    ["Хариуцах байгууллага", record.organization],
  ];

  return (
    <section aria-labelledby="risk-title" className="flex flex-col gap-4 py-4">
      <div className="flex items-start gap-3">
        <span className="mt-1 grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sunken ring-1 ring-line">
          <CategoryGlyph category={record.category} size={18} color={LEVEL_COLORS[record.level]} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="risk-title" className="text-[19px] leading-snug font-semibold tracking-tight text-ink">
            {record.title}
          </h2>
          <p className="mt-0.5 text-[14px] text-muted">{CATEGORY_LABELS[record.category]}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Хаах"
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-sunken text-muted ring-1 ring-line hover:text-ink"
        >
          <IconClose size={16} />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <LevelBadge level={record.level} />
        <StatusBadge status={record.status} />
      </div>

      {record.lifeThreat && (
        <div role="note" className="rounded-2xl border border-danger/40 bg-danger-soft px-3.5 py-3">
          <p className="text-[14px] font-semibold text-danger">Хүний амь насанд шууд аюултай</p>
          <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[13px] text-ink/80">
            {EMERGENCY_NUMBERS.map((e) => (
              <a key={e.number} href={`tel:${e.number}`} className="hover:underline">
                <span className="font-semibold tabular-nums">{e.number}</span> {e.label.toLowerCase()}
              </a>
            ))}
          </p>
        </div>
      )}

      <div className="grid grid-cols-3 gap-2">
        <Link
          href={`/risks/${encodeURIComponent(record.id)}`}
          className="flex flex-col items-center justify-center gap-1 rounded-2xl bg-accent px-2 py-2.5 text-[13px] font-medium text-accent-ink hover:bg-accent-hover"
        >
          <IconInfo size={19} />
          Дэлгэрэнгүй
        </Link>
        <button
          type="button"
          onClick={share}
          className="flex flex-col items-center justify-center gap-1 rounded-2xl bg-sunken px-2 py-2.5 text-[13px] font-medium text-accent ring-1 ring-line hover:bg-line/50"
        >
          <IconShare size={19} />
          Хуваалцах
        </button>
        <a
          href={`https://www.openstreetmap.org/directions?route=%3B${record.lat}%2C${record.lng}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex flex-col items-center justify-center gap-1 rounded-2xl bg-sunken px-2 py-2.5 text-[13px] font-medium text-accent ring-1 ring-line hover:bg-line/50"
        >
          <IconDirections size={19} />
          Чиглэл
        </a>
      </div>
      {note && (
        <p role="status" className="-mt-2 text-center text-[13px] text-muted">
          {note}
        </p>
      )}

      <dl className="divide-y divide-line overflow-hidden rounded-2xl bg-sunken/70 ring-1 ring-line">
        {rows.map(([label, value]) => (
          <div key={label} className="px-3.5 py-3">
            <dt className="text-[12px] text-muted">{label}</dt>
            <dd className="mt-0.5 text-[15px] text-ink">{value || "—"}</dd>
          </div>
        ))}
        <div className="flex items-center gap-3 px-3.5 py-3">
          <div className="min-w-0 flex-1">
            <dt className="text-[12px] text-muted">Координат</dt>
            <dd className="mt-0.5 text-[15px] tabular-nums text-ink">{formatLatLng(record.lat, record.lng)}</dd>
          </div>
          <CopyButton value={formatLatLng(record.lat, record.lng)} label="Координат хуулах" />
        </div>
      </dl>
    </section>
  );
}
