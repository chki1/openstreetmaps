"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { CENTER_HISTORY } from "../../lib/geo/center-history";
import { findCenterAt, ROAD_KM_FROM_UB } from "../../lib/geo/places";
import { weatherLabel } from "../../lib/geo/services";
import { formatDistance, formatDms, formatLatLng, haversineKm } from "../../lib/geo/util";
import { formatCount } from "../../lib/risk/format";
import { LEVEL_COLORS } from "../../lib/risk/labels";
import type { RiskRecord } from "../../lib/risk/types";
import { CategoryGlyph } from "../risk/CategoryGlyph";
import { CopyButton } from "../ui/CopyButton";
import {
  IconClock,
  IconClose,
  IconCloud,
  IconDirections,
  IconExternal,
  IconGlobe,
  IconMountain,
  IconPlus,
  IconRadar,
  IconRoad,
  IconShare,
} from "../ui/icons";
import { usePlaceDetails, type Loadable } from "./usePlaceDetails";

const NEARBY_KM = 5;

export type PointSelection = {
  lat: number;
  lng: number;
  /** Хайлтаас ирсэн бол газрын нэр. */
  title?: string;
  subtitle?: string;
};

function Skeleton({ className = "" }: { className?: string }) {
  return <span className={`inline-block animate-pulse rounded-md bg-line/70 ${className}`} aria-hidden="true" />;
}

function Row({ icon, label, children, action }: { icon: ReactNode; label: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-start gap-3 px-3.5 py-3">
      <span className="mt-0.5 shrink-0 text-muted" aria-hidden="true">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[12px] text-muted">{label}</p>
        <div className="mt-0.5 text-[15px] leading-snug text-ink">{children}</div>
      </div>
      {action}
    </div>
  );
}

function statusText<T>(state: Loadable<T>, render: (data: T) => ReactNode, skeleton = "w-32"): ReactNode {
  if (state.status === "loading") return <Skeleton className={`h-4 ${skeleton}`} />;
  if (state.status === "error") return <span className="text-[14px] text-muted">{state.message}</span>;
  return render(state.data);
}

function ActionButton({
  children,
  label,
  primary = false,
  href,
  onClick,
  external = false,
}: {
  children: ReactNode;
  label: string;
  primary?: boolean;
  href?: string;
  onClick?: () => void;
  external?: boolean;
}) {
  const cls = `flex min-w-0 flex-col items-center justify-center gap-1 rounded-2xl px-2 py-2.5 text-[13px] font-medium transition-colors ${
    primary ? "bg-accent text-accent-ink hover:bg-accent-hover" : "bg-sunken text-accent ring-1 ring-line hover:bg-line/50"
  }`;
  const content = (
    <>
      {children}
      <span className="max-w-full truncate">{label}</span>
    </>
  );
  if (href && external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
        {content}
      </a>
    );
  }
  if (href) {
    return (
      <Link href={href} className={cls}>
        {content}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className={cls}>
      {content}
    </button>
  );
}

export default function PlaceCard({
  point,
  records,
  onClose,
  onSelectRisk,
}: {
  point: PointSelection;
  records: RiskRecord[];
  onClose: () => void;
  onSelectRisk: (r: RiskRecord) => void;
}) {
  const { lat, lng } = point;
  const details = usePlaceDetails(lat, lng);
  const [shareNote, setShareNote] = useState<string | null>(null);

  const info = details.place.status === "ok" ? details.place.data : null;
  const words = details.w3w.status === "ok" ? details.w3w.data.words : null;
  const title = point.title ?? info?.name ?? (details.place.status === "loading" ? null : "Сонгосон цэг");
  const admin = info ? [info.subdistrict, info.district, info.province].filter(Boolean).join(", ") : "";
  const subtitle = point.subtitle || admin;

  // Аймгийн төв (pin) бол товч түүхийг "Дэлгэрэнгүй" товчоор харуулна.
  const center = useMemo(() => findCenterAt(lat, lng), [lat, lng]);
  const history = center ? CENTER_HISTORY[center.id] : undefined;
  const [historyOpen, setHistoryOpen] = useState(false);
  // Нийслэлээс авто замын зай: зөвхөн аймгийн төвүүдэд (нийслэлд өөрт нь байхгүй).
  const roadKm = center ? ROAD_KM_FROM_UB[center.id] : undefined;
  const elevation = details.conditions.status === "ok" ? details.conditions.data.elevationM : null;
  const belowSeaLevel = elevation !== null && elevation < 0;

  const nearby = useMemo(
    () =>
      records
        .map((r) => ({ record: r, km: haversineKm({ lat, lng }, r) }))
        .filter((x) => x.km <= NEARBY_KM)
        .sort((a, b) => a.km - b.km),
    [records, lat, lng],
  );

  const reportParams = new URLSearchParams({ lat: lat.toFixed(6), lng: lng.toFixed(6) });
  if (info?.province) reportParams.set("province", info.province);
  if (info?.district) reportParams.set("district", info.district);
  if (info?.subdistrict) reportParams.set("subdistrict", info.subdistrict);

  async function share() {
    const url = new URL(`/map?lat=${lat.toFixed(6)}&lng=${lng.toFixed(6)}`, window.location.origin).toString();
    const name = title ?? "Байршил";
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: name, text: words ? `${name} ///${words}` : name, url });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setShareNote("Холбоос хуулагдлаа.");
    } catch {
      setShareNote("Холбоосыг хуулах боломжгүй байна.");
    }
  }

  return (
    <section aria-labelledby="place-title" className="flex flex-col gap-4 py-4">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 id="place-title" className="text-[21px] leading-tight font-semibold tracking-tight text-ink">
            {title ?? <Skeleton className="h-6 w-48" />}
          </h2>
          <p className="mt-1 text-[14px] text-muted">
            {subtitle || (details.place.status === "loading" ? <Skeleton className="h-3.5 w-40" /> : "Монгол Улс")}
          </p>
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

      <div className="grid grid-cols-3 gap-2">
        <ActionButton primary label="Мэдээлэх" href={`/report?${reportParams.toString()}`}>
          <IconPlus size={19} />
        </ActionButton>
        <ActionButton label="Хуваалцах" onClick={share}>
          <IconShare size={19} />
        </ActionButton>
        <ActionButton
          label="Чиглэл"
          external
          href={`https://www.openstreetmap.org/directions?route=%3B${lat.toFixed(6)}%2C${lng.toFixed(6)}#map=14/${lat.toFixed(5)}/${lng.toFixed(5)}`}
        >
          <IconDirections size={19} />
        </ActionButton>
      </div>
      {shareNote && (
        <p role="status" className="-mt-2 text-center text-[13px] text-muted">
          {shareNote}
        </p>
      )}

      <div className="divide-y divide-line overflow-hidden rounded-2xl bg-sunken/70 ring-1 ring-line">
        <Row
          icon={<span className="text-[13px] font-bold tracking-[-0.08em] text-[#e11f26]">{"///"}</span>}
          label="what3words хаяг"
          action={words ? <CopyButton value={`///${words}`} label="what3words хаягийг хуулах" /> : undefined}
        >
          {statusText(details.w3w, (d) => (
            <a
              href={`https://what3words.com/${encodeURIComponent(d.words)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium break-all hover:underline"
            >
              <span className="text-[#e11f26]">{"///"}</span>
              {d.words}
            </a>
          ))}
        </Row>

        <Row
          icon={<IconGlobe size={17} />}
          label="Координат"
          action={<CopyButton value={formatLatLng(lat, lng)} label="Координат хуулах" />}
        >
          <span className="tabular-nums">{formatLatLng(lat, lng)}</span>
          <span className="block text-[12px] text-muted tabular-nums">{formatDms(lat, lng)}</span>
        </Row>

        {roadKm !== undefined && (
          <Row icon={<IconRoad size={17} />} label="Улаанбаатараас">
            <span className="tabular-nums">{formatDistance(roadKm)}</span>
            <span className="block text-[12px] text-muted">OpenStreetMap-ийн замын сүлжээгээр тооцсон</span>
          </Row>
        )}

        <Row icon={<IconMountain size={17} />} label={belowSeaLevel ? "Далайн түвшнээс доош" : "Далайн түвшнээс дээш өндөр"}>
          {statusText(
            details.conditions,
            (c) =>
              c.elevationM === null ? (
                "Тодорхойгүй"
              ) : (
                <span className="tabular-nums">{formatCount(Math.abs(Math.round(c.elevationM)))} м</span>
              ),
            "w-20",
          )}
        </Row>

        <Row icon={<IconCloud size={17} />} label="Одоогийн цаг агаар">
          {statusText(
            details.conditions,
            (c) => (
              <>
                {weatherLabel(c.weatherCode)}
                {c.temperatureC !== null && <span className="tabular-nums">, {Math.round(c.temperatureC)}°C</span>}
                <span className="block text-[12px] text-muted tabular-nums">
                  {[
                    c.windMs !== null ? `Салхи ${c.windMs.toFixed(1)} м/с` : null,
                    c.precipitationMm !== null ? `Хур тунадас ${c.precipitationMm.toFixed(1)} мм` : null,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </span>
              </>
            ),
            "w-36",
          )}
        </Row>

        <Row icon={<IconRadar size={17} />} label={`${NEARBY_KM} км радиус дахь эрсдэл`}>
          {nearby.length === 0 ? (
            <span className="text-muted">Бүртгэгдсэн эрсдэл алга.</span>
          ) : (
            <ul className="mt-1 flex flex-col gap-1">
              {nearby.slice(0, 4).map(({ record, km }) => (
                <li key={record.id}>
                  <button
                    type="button"
                    onClick={() => onSelectRisk(record)}
                    className="flex w-full items-center gap-2 rounded-lg text-left hover:underline"
                  >
                    <CategoryGlyph category={record.category} size={13} color={LEVEL_COLORS[record.level]} />
                    <span className="min-w-0 flex-1 truncate">{record.title}</span>
                    <span className="shrink-0 text-[12px] tabular-nums text-muted">{formatDistance(km)}</span>
                  </button>
                </li>
              ))}
              {nearby.length > 4 && <li className="text-[13px] text-muted">бас {nearby.length - 4} бүртгэл</li>}
            </ul>
          )}
        </Row>
      </div>

      {history && (
        <div className="rounded-2xl bg-sunken/70 px-3.5 py-3 ring-1 ring-line">
          <div className="flex items-center gap-3">
            <span className="shrink-0 text-muted" aria-hidden="true">
              <IconClock size={17} />
            </span>
            <p className="min-w-0 flex-1 text-[15px] font-medium text-ink">Товч түүх</p>
            <button
              type="button"
              onClick={() => setHistoryOpen((v) => !v)}
              aria-expanded={historyOpen}
              aria-controls="place-history"
              className="shrink-0 rounded-full bg-surface px-3 py-1.5 text-[13px] font-medium text-accent ring-1 ring-line hover:bg-line/50"
            >
              {historyOpen ? "Хураах" : "Дэлгэрэнгүй"}
            </button>
          </div>
          <div id="place-history" hidden={!historyOpen} className="mt-2.5 pl-7.25">
            <p className="text-[14px] leading-relaxed text-ink/90">{history.text}</p>
            <a
              href={history.source.url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex items-center gap-1 text-[12px] font-medium text-muted hover:text-accent hover:underline"
            >
              Эх сурвалж: {history.source.label}
              <IconExternal size={12} />
            </a>
          </div>
        </div>
      )}

      {info?.label && (
        <div className="px-1">
          <p className="text-[12px] text-muted">Бүтэн хаяг</p>
          <p className="mt-0.5 text-[14px] leading-relaxed text-ink/85">{info.label}</p>
        </div>
      )}

      <p className="px-1 text-[12px] leading-relaxed text-muted">
        Хаяг: OpenStreetMap Nominatim. Өндөршил, цаг агаар: Open-Meteo.{" "}
        <a
          href={`https://www.openstreetmap.org/?mlat=${lat.toFixed(6)}&mlon=${lng.toFixed(6)}#map=17/${lat.toFixed(6)}/${lng.toFixed(6)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
        >
          OpenStreetMap дээр нээх
          <IconExternal size={12} />
        </a>
      </p>
    </section>
  );
}
