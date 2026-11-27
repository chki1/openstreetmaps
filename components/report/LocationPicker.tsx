"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import * as L from "leaflet";
import "leaflet/dist/leaflet.css";
import "../map/leaflet-theme.css";
import { isInMongolia } from "../../lib/geo/mongolia";
import { reversePlace, w3wToPoint, type PlaceInfo } from "../../lib/geo/services";
import { formatLatLng } from "../../lib/geo/util";
import SearchResults from "../map/SearchResults";
import { createMongoliaMap, flyToVisible, mongoliaBounds, pinIcon, readBasemap } from "../map/mapSetup";
import { useMapSearch, type SearchItem } from "../map/useMapSearch";
import { IconClose, IconLocate, IconSearch } from "../ui/icons";

type Props = {
  lat: number | null;
  lng: number | null;
  onPick: (lat: number, lng: number) => void;
  /** Сонгосон цэгийн хаяг тодорхойлогдоход (аймаг, сум, хороог автоматаар бөглөхөд). */
  onResolve: (info: PlaceInfo) => void;
};

type Resolved = { key: string; status: "ok"; info: PlaceInfo } | { key: string; status: "error" };

const BORDER_TOLERANCE_KM = 1.5;

/**
 * Байршил сонгох газрын зураг (зөвхөн Монгол Улс). Газрын зураг дээр дарах, хайх
 * эсвэл өөрийн байршлыг ашиглах гурван аргаар сонгоно. Leaflet нь window-д тулгуурладаг тул
 * зөвхөн browser дээр ачаалагдана (dynamic import, ssr: false — `ReportForm` дотор).
 */
export default function LocationPicker({ lat, lng, onPick, onResolve }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const [resolved, setResolved] = useState<Resolved | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  // Эцэг компонентын callback-уудыг ref-ээр барьснаар map-ийг дахин үүсгэхгүй.
  const callbacks = useRef({ onPick, onResolve });
  useEffect(() => {
    callbacks.current = { onPick, onResolve };
  }, [onPick, onResolve]);

  const getFocus = useCallback(() => {
    const c = mapRef.current?.getCenter();
    return c ? { lat: c.lat, lng: c.lng } : null;
  }, []);
  const search = useMapSearch({ records: [], getFocus });

  const pick = useCallback((la: number, ln: number, fly: boolean, zoom = 15) => {
    if (!isInMongolia(la, ln, BORDER_TOLERANCE_KM)) {
      setNotice("Энэ цэг Монгол Улсын нутаг дэвсгэрээс гадуур байна.");
      return;
    }
    setNotice(null);
    callbacks.current.onPick(Number(la.toFixed(6)), Number(ln.toFixed(6)));
    const m = mapRef.current;
    if (fly && m) flyToVisible(m, [la, ln], zoom, 0);
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const { map } = createMongoliaMap(container, { basemap: readBasemap(), zoomControl: true });
    map.fitBounds(mongoliaBounds(), { padding: [12, 12], animate: false });
    map.on("click", (e: L.LeafletMouseEvent) => pick(e.latlng.lat, e.latlng.lng, false));
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, [pick]);

  // Утгыг гаднаас (координатын талбар) өөрчлөхөд pin-ийг шинэчилнэ.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (lat === null || lng === null) {
      markerRef.current?.remove();
      markerRef.current = null;
      return;
    }
    if (!markerRef.current) {
      markerRef.current = L.marker([lat, lng], { icon: pinIcon(), interactive: false, keyboard: false }).addTo(map);
    } else {
      markerRef.current.setLatLng([lat, lng]);
    }
  }, [lat, lng]);

  // Сонгосон цэгийн хаягийг тодорхойлно. Координатыг гараар бичих үед хүсэлт олширохгүйн тулд хүлээнэ.
  useEffect(() => {
    if (lat === null || lng === null || !isInMongolia(lat, lng, BORDER_TOLERANCE_KM)) return;
    const controller = new AbortController();
    const key = `${lat},${lng}`;
    const timer = window.setTimeout(() => {
      reversePlace(lat, lng, controller.signal).then(
        (info) => {
          setResolved({ key, status: "ok", info });
          callbacks.current.onResolve(info);
        },
        () => {
          if (!controller.signal.aborted) setResolved({ key, status: "error" });
        },
      );
    }, 500);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [lat, lng]);

  async function handlePick(item: SearchItem) {
    search.setOpen(false);
    inputRef.current?.blur();
    if (item.type === "risk") return;
    if (item.type === "w3w") {
      search.setText(`///${item.words}`);
      const r = await w3wToPoint(item.words, AbortSignal.timeout(10000)).catch(() => null);
      if (!r || !r.ok) {
        setNotice(r ? r.message : "what3words үйлчилгээ хариу өгсөнгүй.");
        return;
      }
      pick(r.lat, r.lng, true, 18);
      return;
    }
    search.setText(item.name);
    search.remember({
      id: `${item.lat.toFixed(5)},${item.lng.toFixed(5)}`,
      name: item.name,
      detail: item.detail,
      lat: item.lat,
      lng: item.lng,
    });
    pick(item.lat, item.lng, true, item.type === "aimag" ? 12 : item.kind === "settlement" ? 13 : 16);
  }

  function locateMe() {
    if (!("geolocation" in navigator) || !window.isSecureContext) {
      setNotice("Энэ хөтөч эсвэл холболт байршил тодорхойлохыг дэмжихгүй байна (https шаардлагатай).");
      return;
    }
    setLocating(true);
    setNotice(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        pick(pos.coords.latitude, pos.coords.longitude, true, 16);
      },
      (err) => {
        setLocating(false);
        setNotice(err.code === err.PERMISSION_DENIED ? "Байршил тогтоох зөвшөөрөл олгогдоогүй байна." : "Таны байршлыг тодорхойлж чадсангүй.");
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 },
    );
  }

  const key = lat !== null && lng !== null ? `${lat},${lng}` : null;
  const current = resolved && resolved.key === key ? resolved : null;
  const address = current?.status === "ok" ? [current.info.subdistrict, current.info.district, current.info.province].filter(Boolean).join(", ") : "";

  return (
    <div className="flex flex-col gap-3">
      <div className="relative z-1100">
        <div className="relative">
          <IconSearch size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
          <input
            ref={inputRef}
            type="search"
            role="combobox"
            aria-expanded={search.open}
            aria-controls={search.listboxId}
            aria-autocomplete="list"
            aria-activedescendant={search.open && search.activeIndex >= 0 ? search.optionId(search.activeIndex) : undefined}
            aria-label="Байршил хайх: газар, хаяг эсвэл what3words"
            placeholder="Газар, хаяг эсвэл ///3.үгт.хаяг хайх"
            value={search.query}
            onChange={(e) => search.setQuery(e.target.value)}
            onFocus={() => search.setOpen(true)}
            onBlur={() => search.setOpen(false)}
            onKeyDown={(e) => search.onKeyDown(e, handlePick)}
            maxLength={200}
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="search"
            className="h-12 w-full rounded-xl border border-line-strong bg-surface pr-11 pl-10 text-base text-ink placeholder:text-muted/80 hover:border-ink/40 focus-visible:border-accent focus-visible:outline-3 focus-visible:outline-offset-0 focus-visible:outline-accent/25 [&::-webkit-search-cancel-button]:appearance-none"
          />
          {search.query && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => search.setQuery("")}
              aria-label="Хайлтыг цэвэрлэх"
              className="absolute top-1/2 right-2.5 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-sunken hover:text-ink"
            >
              <IconClose size={15} />
            </button>
          )}
        </div>
        {search.open && (
          <div className="absolute inset-x-0 top-[calc(100%+6px)] max-h-80 overflow-y-auto rounded-2xl border border-line bg-surface p-1.5 shadow-[0_24px_48px_-20px_rgb(0_0_0/0.5)]">
            <SearchResults search={search} onPick={handlePick} dense />
          </div>
        )}
      </div>

      <div className="relative isolate z-0 h-72 overflow-hidden rounded-xl border border-line sm:h-96">
        <div
          ref={containerRef}
          role="application"
          aria-label="Байршил сонгох газрын зураг. Дарж координат сонгоно."
          className="absolute inset-0"
        />
        <button
          type="button"
          onClick={locateMe}
          disabled={locating}
          className="absolute top-3 right-3 z-1000 inline-flex h-10 items-center gap-2 rounded-full border border-line bg-surface/95 px-3.5 text-sm font-medium text-ink shadow-[0_8px_22px_-10px_rgb(0_0_0/0.45)] backdrop-blur hover:bg-sunken disabled:opacity-60"
        >
          <IconLocate size={17} className={locating ? "animate-pulse text-accent" : "text-accent"} />
          {locating ? "Тодорхойлж байна…" : "Миний байршил"}
        </button>
      </div>

      <div className="min-h-[2.75rem] text-sm" aria-live="polite">
        {notice ? (
          <p className="text-danger">{notice}</p>
        ) : key === null ? (
          <p className="text-muted">Газрын зураг дээр дарах, хайх эсвэл өөрийн байршлаа ашиглан сонгоно уу.</p>
        ) : (
          <p className="text-ink">
            <span className="font-medium">
              {current?.status === "ok"
                ? address || current.info.label || "Хаяг тодорхойгүй газар"
                : current?.status === "error"
                  ? "Хаягийг тодорхойлж чадсангүй"
                  : "Хаягийг тодорхойлж байна…"}
            </span>
            <span className="block text-[13px] tabular-nums text-muted">
              {lat !== null && lng !== null ? formatLatLng(lat, lng) : ""}
            </span>
          </p>
        )}
      </div>
    </div>
  );
}
