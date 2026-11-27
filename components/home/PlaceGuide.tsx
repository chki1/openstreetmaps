"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { formatCount } from "../../lib/format";
import { CENTER_HISTORY } from "../../lib/geo/center-history";
import { AIMAG_CENTERS, ELEVATION_M, matchesAimag, ROAD_KM_FROM_UB, type AimagCenter } from "../../lib/geo/places";
import { formatDistance } from "../../lib/geo/util";
import { IconClose, IconExternal, IconMap, IconSearch } from "../ui/icons";

// Нүүр хуудасны гол хэсэг: нийслэл ба 21 аймгийн төвийн карт. Карт бүр өөрөө мэдээлэлтэй
// (зай, өндөр, товч түүх), газрын зураг руу нэг товшилтоор шилжинэ.

export type DistrictLink = { id: string; name: string; lat: number; lng: number };

const CAPITAL_ID = "ulaanbaatar";

function mapHref(lat: number, lng: number, zoom?: number): string {
  const params = new URLSearchParams({ lat: lat.toFixed(6), lng: lng.toFixed(6) });
  if (zoom) params.set("z", String(zoom));
  return `/map?${params.toString()}`;
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-sunken px-3 py-2.5 ring-1 ring-line">
      <dt className="text-[12px] text-muted">{label}</dt>
      <dd className="mt-0.5 text-[16px] font-semibold tabular-nums text-ink">{value}</dd>
    </div>
  );
}

function History({ id, open }: { id: string; open: boolean }) {
  const history = CENTER_HISTORY[id];
  if (!history) return null;
  return (
    <div id={`history-${id}`} hidden={!open} className="text-[15px] leading-relaxed text-ink/90">
      <p>{history.text}</p>
      <a
        href={history.source.url}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-2 inline-flex items-center gap-1 text-[13px] font-medium text-muted hover:text-accent hover:underline"
      >
        Эх сурвалж: {history.source.label}
        <IconExternal size={12} />
      </a>
    </div>
  );
}

function CardActions({ center, open, onToggle }: { center: AimagCenter; open: boolean; onToggle: () => void }) {
  return (
    <div className="mt-auto flex flex-wrap gap-2 pt-1">
      {CENTER_HISTORY[center.id] && (
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={`history-${center.id}`}
          className="inline-flex h-10 items-center rounded-full bg-sunken px-4 text-[14px] font-medium text-ink ring-1 ring-line transition-colors hover:bg-line/50"
        >
          {open ? "Хураах" : "Дэлгэрэнгүй"}
        </button>
      )}
      <Link
        href={mapHref(center.lat, center.lng)}
        className="inline-flex h-10 items-center gap-1.5 rounded-full bg-accent px-4 text-[14px] font-medium text-accent-ink transition-colors hover:bg-accent-hover"
      >
        <IconMap size={16} />
        Газрын зураг дээр
      </Link>
    </div>
  );
}

function CenterCard({ center }: { center: AimagCenter }) {
  const [open, setOpen] = useState(false);
  const road = ROAD_KM_FROM_UB[center.id];
  const elevation = ELEVATION_M[center.id];
  return (
    <article className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5">
      <div>
        <p className="text-[14px] text-muted">{center.province}</p>
        <h3 className="mt-0.5 text-[21px] leading-tight font-semibold tracking-tight text-ink">{center.name}</h3>
      </div>
      <dl className="grid grid-cols-2 gap-2">
        {road !== undefined && <Fact label="Улаанбаатараас" value={formatDistance(road)} />}
        {elevation !== undefined && <Fact label="Далайн түвшнээс дээш" value={`${formatCount(elevation)} м`} />}
      </dl>
      <History id={center.id} open={open} />
      <CardActions center={center} open={open} onToggle={() => setOpen((v) => !v)} />
    </article>
  );
}

function CapitalCard({ center, districts }: { center: AimagCenter; districts: DistrictLink[] }) {
  const [open, setOpen] = useState(false);
  const elevation = ELEVATION_M[center.id];
  return (
    <article className="grid gap-6 rounded-2xl border border-line bg-surface p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="flex flex-col gap-4">
        <div>
          <p className="text-[14px] text-muted">{center.province}</p>
          <h3 className="mt-0.5 font-display text-[clamp(1.6rem,3.5vw,2.1rem)] leading-tight font-medium tracking-[-0.01em] text-ink">
            {center.name}
          </h3>
        </div>
        <dl className="grid grid-cols-2 gap-2">
          {elevation !== undefined && <Fact label="Далайн түвшнээс дээш" value={`${formatCount(elevation)} м`} />}
          <Fact label="Дүүрэг" value={String(districts.length)} />
        </dl>
        <History id={center.id} open={open} />
        <CardActions center={center} open={open} onToggle={() => setOpen((v) => !v)} />
      </div>
      <div>
        <h4 className="text-[15px] font-semibold text-ink">Дүүргүүд</h4>
        <p className="mt-1 text-[14px] text-muted">Дүүргийн нэр дээр дарж газрын зураг дээрээс харна.</p>
        <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {districts.map((d) => (
            <li key={d.id}>
              <Link
                href={mapHref(d.lat, d.lng, 11)}
                className="flex h-11 items-center rounded-xl bg-sunken px-3 text-[15px] text-ink ring-1 ring-line transition-colors hover:bg-line/50"
              >
                {d.name}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
}

export default function PlaceGuide({ districts }: { districts: DistrictLink[] }) {
  const filterId = useId();
  const [query, setQuery] = useState("");
  const capital = AIMAG_CENTERS.find((c) => c.id === CAPITAL_ID);
  const aimags = AIMAG_CENTERS.filter((c) => c.id !== CAPITAL_ID);
  const q = query.trim().toLowerCase();
  const visible = aimags.filter((c) => matchesAimag(c, q));

  return (
    <div className="flex flex-col gap-12">
      {capital && (
        <section aria-labelledby="capital-heading" className="flex flex-col gap-4">
          <h2 id="capital-heading" className="text-[22px] font-semibold tracking-tight text-ink">
            Нийслэл
          </h2>
          <CapitalCard center={capital} districts={districts} />
        </section>
      )}

      <section aria-labelledby="aimag-heading" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div>
            <h2 id="aimag-heading" className="text-[22px] font-semibold tracking-tight text-ink">
              21 аймгийн төв
            </h2>
            <p className="mt-1 text-[15px] text-muted">Зай нь Улаанбаатараас авто замаар тооцсон.</p>
          </div>
          <div className="relative w-full sm:w-72">
            <label htmlFor={filterId} className="sr-only">
              Аймаг эсвэл хотын нэрээр шүүх
            </label>
            <IconSearch size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
            <input
              id={filterId}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Аймаг, хотын нэр"
              autoComplete="off"
              className="h-11 w-full rounded-full border border-line bg-surface pr-10 pl-10 text-[15px] text-ink placeholder:text-muted focus:border-accent focus:outline-none [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Шүүлтүүрийг цэвэрлэх"
                className="absolute top-1/2 right-2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-sunken hover:text-ink"
              >
                <IconClose size={15} />
              </button>
            )}
          </div>
        </div>

        {visible.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line px-5 py-8 text-center text-[15px] text-muted">
            &quot;{query.trim()}&quot; нэртэй аймаг, хот олдсонгүй.
          </p>
        ) : (
          <ul className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((c) => (
              <li key={c.id}>
                <CenterCard center={c} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
