"use client";

import { useEffect, useId, useMemo, useState, type KeyboardEvent } from "react";
import type { LatLng } from "../../lib/geo/mongolia";
import { AIMAG_CENTERS, matchesAimag, type AimagCenter } from "../../lib/geo/places";
import { suggestPlaces, w3wSuggest, type PlaceHit, type PlaceKind, type W3WSuggestion } from "../../lib/geo/services";
import { haversineKm } from "../../lib/geo/util";
import { looksLikeW3W, parseW3W, w3wSuggestInput } from "../../lib/geo/w3w";
import type { RiskRecord } from "../../lib/risk/types";
import { addRecent, readRecent, writeRecent, type RecentPlace } from "./recent";

// Газрын зургийн хайлт: бичих зуур санал болгоно.
//  - хоосон үед: сүүлд хайсан газрууд + аймгийн төвүүд;
//  - бичихэд: what3words, аймгийн төв, эрсдлийн бүртгэл, OSM-ийн газар/хаяг (Photon).

export type PlaceLikeItem = {
  type: "recent" | "aimag" | "place";
  key: string;
  name: string;
  detail: string;
  lat: number;
  lng: number;
  kind: PlaceKind;
};

export type SearchItem =
  | PlaceLikeItem
  | { type: "risk"; key: string; record: RiskRecord }
  | { type: "w3w"; key: string; words: string; nearestPlace: string | null };

export type SearchGroup = {
  id: string;
  title: string;
  items: SearchItem[];
  note?: { tone: "muted" | "error"; text: string };
  action?: { label: string; onClick: () => void };
};

type Remote<T> = { q: string; status: "ok"; items: T[] } | { q: string; status: "error"; message: string };

const PLACE_MIN_CHARS = 2;
const PLACE_DEBOUNCE_MS = 250;
const W3W_DEBOUNCE_MS = 300;

function aimagItem(a: AimagCenter): PlaceLikeItem {
  return { type: "aimag", key: `aimag-${a.id}`, name: a.name, detail: a.province, lat: a.lat, lng: a.lng, kind: "settlement" };
}

export function itemPoint(item: SearchItem): LatLng | null {
  if (item.type === "risk") return { lat: item.record.lat, lng: item.record.lng };
  if (item.type === "w3w") return null;
  return { lat: item.lat, lng: item.lng };
}

export function useMapSearch({
  records,
  getFocus,
  initialQuery = "",
}: {
  records: RiskRecord[];
  /** Хайлтыг ойртуулах цэг (жишээ нь газрын зургийн төв). Тогтвортой функц байх ёстой. */
  getFocus: () => LatLng | null;
  initialQuery?: string;
}) {
  const listboxId = useId();
  const [query, setQueryState] = useState(initialQuery);
  const [open, setOpen] = useState(initialQuery.length > 0);
  const [active, setActive] = useState(-1);
  const [recent, setRecent] = useState<RecentPlace[]>(() => readRecent());
  const [places, setPlaces] = useState<Remote<PlaceHit> | null>(null);
  const [w3w, setW3w] = useState<Remote<W3WSuggestion> | null>(null);

  const q = query.trim();
  const qLower = q.toLowerCase();
  const w3wInput = w3wSuggestInput(q);
  const w3wTyping = looksLikeW3W(q);
  const placeQuery = q.length >= PLACE_MIN_CHARS && !w3wTyping;

  // OSM газрын санал (Photon). Хариуг query-тай нь хадгалж, хуучин хариуг шинэ query-д харуулахгүй.
  useEffect(() => {
    if (!placeQuery) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      suggestPlaces(q, getFocus(), controller.signal).then(
        (items) => setPlaces({ q, status: "ok", items }),
        () => {
          if (!controller.signal.aborted) setPlaces({ q, status: "error", message: "Газрын хайлт түр ажиллахгүй байна." });
        },
      );
    }, PLACE_DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [q, placeQuery, getFocus]);

  // what3words AutoSuggest.
  useEffect(() => {
    if (!w3wInput) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      w3wSuggest(w3wInput, getFocus(), controller.signal).then(
        (r) =>
          setW3w(r.ok ? { q: w3wInput, status: "ok", items: r.suggestions } : { q: w3wInput, status: "error", message: r.message }),
        () => {
          if (!controller.signal.aborted)
            setW3w({ q: w3wInput, status: "error", message: "what3words үйлчилгээнд холбогдож чадсангүй." });
        },
      );
    }, W3W_DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [w3wInput, getFocus]);

  const groups = useMemo<SearchGroup[]>(() => {
    const out: SearchGroup[] = [];

    if (!q) {
      if (recent.length > 0) {
        out.push({
          id: "recent",
          title: "Сүүлд хайсан",
          items: recent.map((r) => ({ type: "recent", key: `recent-${r.id}`, name: r.name, detail: r.detail, lat: r.lat, lng: r.lng, kind: "poi" })),
          action: {
            label: "Цэвэрлэх",
            onClick: () => {
              setRecent([]);
              writeRecent([]);
            },
          },
        });
      }
      out.push({ id: "aimag", title: "Аймгийн төвүүд", items: AIMAG_CENTERS.map(aimagItem) });
      return out;
    }

    if (w3wTyping) {
      const full = parseW3W(q);
      const current = w3w && w3w.q === w3wInput ? w3w : null;
      const items: SearchItem[] = [];
      if (current?.status === "ok") {
        for (const s of current.items) items.push({ type: "w3w", key: `w3w-${s.words}`, words: s.words, nearestPlace: s.nearestPlace });
      }
      if (full && !items.some((i) => i.type === "w3w" && i.words === full)) {
        items.unshift({ type: "w3w", key: `w3w-${full}`, words: full, nearestPlace: null });
      }
      let note: SearchGroup["note"];
      if (!w3wInput) note = { tone: "muted", text: "3 үгт хаягаа бичнэ үү. Жишээ: ///үг.үг.үг" };
      else if (!current) note = { tone: "muted", text: "Хайж байна…" };
      else if (current.status === "error") note = { tone: "error", text: current.message };
      out.push({ id: "w3w", title: "what3words", items, note });
      return out;
    }

    const aimags = AIMAG_CENTERS.filter((a) => matchesAimag(a, qLower)).slice(0, 4);
    if (aimags.length > 0) out.push({ id: "aimag", title: "Аймгийн төвүүд", items: aimags.map(aimagItem) });

    const risks = records.filter((r) => `${r.id} ${r.title}`.toLowerCase().includes(qLower)).slice(0, 5);
    if (risks.length > 0) {
      out.push({ id: "risk", title: "Эрсдлийн бүртгэл", items: risks.map((r) => ({ type: "risk", key: `risk-${r.id}`, record: r })) });
    }

    if (placeQuery) {
      const current = places && places.q === q ? places : null;
      if (!current) {
        out.push({ id: "place", title: "Газар, хаяг", items: [], note: { tone: "muted", text: "Хайж байна…" } });
      } else if (current.status === "error") {
        out.push({ id: "place", title: "Газар, хаяг", items: [], note: { tone: "error", text: current.message } });
      } else {
        // Аймгийн төвтэй давхцах (2 км дотор) илэрцийг хасна.
        const items = current.items
          .filter((hit) => !aimags.some((a) => haversineKm(a, hit) < 2 && hit.kind === "settlement"))
          .map<SearchItem>((hit) => ({ type: "place", key: `place-${hit.id}`, name: hit.name, detail: hit.detail, lat: hit.lat, lng: hit.lng, kind: hit.kind }));
        const nothingElse = aimags.length === 0 && risks.length === 0;
        out.push({
          id: "place",
          title: "Газар, хаяг",
          items,
          note: items.length === 0 && nothingElse ? { tone: "muted", text: `"${q}" нэртэй газар Монгол Улсад олдсонгүй.` } : undefined,
        });
      }
    } else if (out.length === 0) {
      out.push({ id: "hint", title: "Хайлт", items: [], note: { tone: "muted", text: "Дор хаяж 2 тэмдэгт бичнэ үү." } });
    }
    return out;
  }, [q, qLower, recent, records, places, w3w, w3wInput, w3wTyping, placeQuery]);

  const flat = useMemo(() => groups.flatMap((g) => g.items), [groups]);
  const activeIndex = active >= 0 && active < flat.length ? active : -1;

  /** Хэрэглэгч бичихэд: санал нээгдэж, сонголт эхнээс эхэлнэ. */
  function setQuery(value: string) {
    setQueryState(value);
    setActive(-1);
    setOpen(true);
  }

  /** Сонгосон газрын нэрийг талбарт тавих (санал нээхгүй). */
  function setText(value: string) {
    setQueryState(value);
    setActive(-1);
  }

  function remember(entry: RecentPlace) {
    setRecent((list) => {
      const next = addRecent(list, entry);
      writeRecent(next);
      return next;
    });
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>, onPick: (item: SearchItem) => void) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      if (flat.length > 0) setActive((i) => (i + 1) % flat.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setOpen(true);
      if (flat.length > 0) setActive((i) => (i <= 0 ? flat.length - 1 : i - 1));
    } else if (e.key === "Enter") {
      if (!open || flat.length === 0) return;
      e.preventDefault();
      onPick(flat[activeIndex >= 0 ? activeIndex : 0]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      if (query) setText("");
      else {
        setOpen(false);
        e.currentTarget.blur();
      }
    }
  }

  return {
    listboxId,
    optionId: (i: number) => `${listboxId}-o${i}`,
    query,
    setQuery,
    setText,
    open,
    setOpen,
    groups,
    flat,
    activeIndex,
    setActive,
    onKeyDown,
    remember,
  };
}

export type MapSearch = ReturnType<typeof useMapSearch>;
