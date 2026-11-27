"use client";

import type { MouseEvent } from "react";
import type { LatLng } from "../../lib/geo/mongolia";
import { formatDistance, haversineKm } from "../../lib/geo/util";
import { LEVEL_COLORS } from "../../lib/risk/labels";
import { CategoryGlyph } from "../risk/CategoryGlyph";
import { IconCity, IconClock, IconPin, IconRoad } from "../ui/icons";
import { itemPoint, type MapSearch, type SearchItem } from "./useMapSearch";

// Хайлтын санал: combobox-ийн listbox. Товшиход input-ийн фокус алдагдахгүйн тулд mousedown-ийг хориглоно.

function keepFocus(e: MouseEvent) {
  e.preventDefault();
}

function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim().replace(/^\/{1,3}/, "");
  const idx = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (idx < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, idx)}
      <span className="font-semibold text-ink">{text.slice(idx, idx + q.length)}</span>
      {text.slice(idx + q.length)}
    </>
  );
}

function ItemIcon({ item }: { item: SearchItem }) {
  const base = "grid h-9 w-9 shrink-0 place-items-center rounded-full";
  if (item.type === "risk") {
    return (
      <span className={`${base} bg-sunken ring-1 ring-line`}>
        <CategoryGlyph category={item.record.category} size={15} color={LEVEL_COLORS[item.record.level]} />
      </span>
    );
  }
  if (item.type === "w3w") {
    return (
      <span className={`${base} bg-[#e11f26] text-[13px] font-bold tracking-[-0.08em] text-white`} aria-hidden="true">
        {"///"}
      </span>
    );
  }
  if (item.type === "recent") {
    return (
      <span className={`${base} bg-sunken text-muted ring-1 ring-line`}>
        <IconClock size={17} />
      </span>
    );
  }
  if (item.type === "aimag" || item.kind === "settlement") {
    return (
      <span className={`${base} bg-accent-soft text-accent`}>
        <IconCity size={17} />
      </span>
    );
  }
  if (item.kind === "street") {
    return (
      <span className={`${base} bg-sunken text-muted ring-1 ring-line`}>
        <IconRoad size={17} />
      </span>
    );
  }
  return (
    <span className={`${base} bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-300`}>
      <IconPin size={17} />
    </span>
  );
}

function itemTexts(item: SearchItem): { title: string; detail: string } {
  if (item.type === "risk") return { title: item.record.title, detail: `${item.record.id}, ${item.record.province}` };
  if (item.type === "w3w") return { title: `///${item.words}`, detail: item.nearestPlace ?? "what3words хаяг" };
  return { title: item.name, detail: item.detail };
}

export default function SearchResults({
  search,
  onPick,
  origin,
  dense = false,
}: {
  search: MapSearch;
  onPick: (item: SearchItem) => void;
  /** Хэрэглэгчийн байршил: санал бүрт хүртэлх зайг харуулна. */
  origin?: LatLng | null;
  dense?: boolean;
}) {
  // Бүлэг бүрийн эхний индексийг урьдчилан тооцоолно (aria-activedescendant-д нэг дараалал хэрэгтэй).
  const starts: number[] = [];
  let total = 0;
  for (const g of search.groups) {
    starts.push(total);
    total += g.items.length;
  }

  return (
    <div id={search.listboxId} role="listbox" aria-label="Хайлтын санал" className="flex flex-col">
      {search.groups.map((group, gi) => (
        <div
          key={group.id}
          role="group"
          aria-label={group.title}
          className={dense ? "py-1" : "border-b border-line py-3 last:border-b-0"}
        >
          <div className="flex items-baseline justify-between gap-3 px-2 pb-1.5">
            <span className="text-[13px] font-medium text-muted" aria-hidden="true">
              {group.title}
            </span>
            {group.action && (
              <button
                type="button"
                onMouseDown={keepFocus}
                onClick={group.action.onClick}
                className="rounded text-[13px] font-medium text-accent hover:underline"
              >
                {group.action.label}
              </button>
            )}
          </div>

          {group.items.map((item, ii) => {
            const index = starts[gi] + ii;
            const selected = index === search.activeIndex;
            const { title, detail } = itemTexts(item);
            const point = itemPoint(item);
            const distance = origin && point ? formatDistance(haversineKm(origin, point)) : null;
            return (
              <div
                key={item.key}
                id={search.optionId(index)}
                role="option"
                aria-selected={selected}
                onMouseDown={keepFocus}
                onClick={() => onPick(item)}
                onMouseMove={() => {
                  if (!selected) search.setActive(index);
                }}
                className={`flex cursor-pointer items-center gap-3 rounded-xl px-2 ${dense ? "py-1.5" : "py-2"} ${
                  selected ? "bg-sunken" : ""
                }`}
              >
                <ItemIcon item={item} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] text-ink/85">
                    <Highlight text={title} query={search.query} />
                  </span>
                  {detail && <span className="block truncate text-[13px] text-muted">{detail}</span>}
                </span>
                {distance && <span className="shrink-0 text-[12px] tabular-nums text-muted">{distance}</span>}
              </div>
            );
          })}

          {group.note && (
            <p className={`px-2 py-1.5 text-[14px] leading-snug ${group.note.tone === "error" ? "text-danger" : "text-muted"}`}>
              {group.note.text}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}
