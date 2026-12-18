"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from "react";
import * as L from "leaflet";
import { isInMongolia, type LatLng } from "../../lib/geo/mongolia";
import { w3wToPoint } from "../../lib/geo/services";
import { IconClose, IconExitFullscreen, IconFitBounds, IconFullscreen, IconLocate, IconNavigate } from "../ui/icons";
import BasemapPicker from "./BasemapPicker";
import MapSidePanel from "./MapSidePanel";
import type { PointSelection } from "./PlaceCard";
import {
  createMongoliaMap,
  ensureVisible,
  flyToVisible,
  mongoliaBounds,
  pinIcon,
  prefersReducedMotion,
  readBasemap,
  writeBasemap,
  type BasemapId,
} from "./mapSetup";
import type { FictionalPlace, FictionalPoint } from "../../lib/geo/fictional-points";
import { addAdminLayers, type AdminLayers } from "./adminLayers";
import { addPointsLayer, type FocusTarget, type PointsLayer } from "./pointsLayer";
import type { AdminLayerState, MapSelection } from "./types";
import { useMapSearch, type SearchItem } from "./useMapSearch";
import { useSheet, type Detent } from "./useSheet";

/** osm-map.css-ийн breakpoint-той ижил: үүнээс нарийн дэлгэцэнд самбар доороос гарч ирнэ. */
const COMPACT_QUERY = "(max-width: 899.98px)";
const NOTICE_MS = 4500;

// Geolocation алдааны кодууд: 1 = зөвшөөрөлгүй, 2 = олдсонгүй, 3 = хугацаа хэтэрсэн.
const GEO_ERRORS: Record<number, string> = {
  1: "Байршил тогтоох зөвшөөрөл олгогдоогүй байна.",
  2: "Таны байршлыг олох боломжгүй байна.",
  3: "Байршлыг тодорхойлж байна…",
};

type Props = {
  /** URL-аас ирсэн цэг (жишээ: /map?lat=47.9&lng=106.9) — хуваалцсан холбоос. */
  initialPoint: LatLng | null;
  /** URL-аас ирсэн томруулалт (/map?...&z=12). Байхгүй бол 15. */
  initialZoom: number | null;
  /** Нүүр хуудасны хайлтаас ирсэн текст (/map?q=...). */
  initialQuery: string;
};

type Notice = { text: string; tone: "info" | "error" };

type MapHandlers = {
  mapClick: (lat: number, lng: number) => void;
  fictionalPointClick: (point: FictionalPoint, place: FictionalPlace) => void;
  placeFocus: (target: FocusTarget) => void;
  userDotClick: (p: LatLng) => void;
  clear: () => void;
};

function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** URL-ийг навигацигүйгээр шинэчилнэ: холбоосыг хуваалцах, хуудсыг дахин ачаалахад сонголт хадгалагдана. */
function syncUrl(state: LatLng | null) {
  const params = new URLSearchParams();
  if (state) {
    params.set("lat", state.lat.toFixed(6));
    params.set("lng", state.lng.toFixed(6));
  }
  const qs = params.toString();
  window.history.replaceState(null, "", qs ? `/map?${qs}` : "/map");
}

export default function OsmMap({ initialPoint, initialZoom, initialQuery }: Props) {
  const stageRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const applyBasemapRef = useRef<((id: BasemapId) => void) | null>(null);
  // Map үүссэн эсэхийг React-д мэдэгдэхийн тулд state-д хадгалдаг (effect-үүдийн dependency).
  const [map, setMap] = useState<L.Map | null>(null);

  const adminLayersRef = useRef<AdminLayers | null>(null);
  const pointsLayerRef = useRef<PointsLayer | null>(null);
  const pinRef = useRef<L.Marker | null>(null);

  // Live location (geolocation)
  const watchIdRef = useRef<number | null>(null);
  const userDotRef = useRef<L.CircleMarker | null>(null);
  const accuracyRef = useRef<L.Circle | null>(null);
  const hasCenteredRef = useRef(false);
  const [tracking, setTracking] = useState(false);
  const [geoStatus, setGeoStatus] = useState<string | null>(null);
  const [userPos, setUserPos] = useState<LatLng | null>(null);

  const compact = useMediaQuery(COMPACT_QUERY);

  const startPoint = useMemo(
    () => (initialPoint && isInMongolia(initialPoint.lat, initialPoint.lng, 1) ? initialPoint : null),
    [initialPoint],
  );

  const initialDetent: Detent = initialQuery ? "full" : startPoint ? "half" : "peek";
  const shellRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const sheet = useSheet(compact, initialDetent, { panelRef, headRef, shellRef });

  const [selection, setSelection] = useState<MapSelection | null>(() =>
    startPoint ? { kind: "point", lat: startPoint.lat, lng: startPoint.lng } : null,
  );
  const [adminLayers, setAdminLayers] = useState<AdminLayerState>({ districts: true, points: true });
  const [basemap, setBasemap] = useState<BasemapId>(() => readBasemap());
  const initialBasemapRef = useRef(basemap);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const noticeTimer = useRef<number | null>(null);

  const getFocus = useCallback((): LatLng | null => {
    const c = mapRef.current?.getCenter();
    return c ? { lat: c.lat, lng: c.lng } : null;
  }, []);
  const search = useMapSearch({ getFocus, initialQuery });

  // Газрын зургийн listener-үүдэд хэрэгтэй сүүлийн утгууд (listener-ийг дахин холбохгүйн тулд ref-д).
  const latest = useRef({ compact, occlusion: sheet.occlusion, halfHeight: sheet.visibleFor("half") });
  useEffect(() => {
    latest.current = { compact, occlusion: sheet.occlusion, halfHeight: sheet.visibleFor("half") };
  });

  const flash = useCallback((text: string, tone: Notice["tone"] = "info") => {
    setNotice({ text, tone });
    if (noticeTimer.current !== null) window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(null), NOTICE_MS);
  }, []);

  useEffect(
    () => () => {
      if (noticeTimer.current !== null) window.clearTimeout(noticeTimer.current);
    },
    [],
  );

  // --- Тэмдэглэгээ (pin) ---

  const placePin = useCallback((m: L.Map, lat: number, lng: number) => {
    pinRef.current?.remove();
    // Шинээр нэмэх бүрт буух хөдөлгөөн дахин тоглоно.
    pinRef.current = L.marker([lat, lng], { icon: pinIcon(), interactive: false, keyboard: false, zIndexOffset: 1000 }).addTo(m);
  }, []);

  /** Гар утсанд сонголт хийхэд самбар хагас нээгдэх тул газрын зургийн доод хэсэг халхлагдана. */
  function occlusionAfterSelect(): number {
    return compact ? sheet.visibleFor("half") : 0;
  }

  // --- Сонголтын үйлдлүүд ---

  function selectPoint(p: PointSelection, how: "click" | "fly", zoom?: number) {
    const m = mapRef.current;
    setSelection({ kind: "point", ...p });
    search.setOpen(false);
    syncUrl({ lat: p.lat, lng: p.lng });
    if (compact) sheet.setDetent("half");
    if (!m) return;
    placePin(m, p.lat, p.lng);
    if (how === "click") ensureVisible(m, [p.lat, p.lng], occlusionAfterSelect());
    else flyToVisible(m, [p.lat, p.lng], zoom ?? Math.max(m.getZoom(), 15), occlusionAfterSelect());
  }

  function clearSelection() {
    setSelection(null);
    syncUrl(null);
    pinRef.current?.remove();
    pinRef.current = null;
    if (compact) sheet.setDetent("peek");
  }

  async function handlePick(item: SearchItem) {
    search.setOpen(false);
    searchInputRef.current?.blur();
    if (item.type === "w3w") {
      search.setText(`///${item.words}`);
      flash("what3words хаягийг хайж байна…");
      let r: Awaited<ReturnType<typeof w3wToPoint>>;
      try {
        r = await w3wToPoint(item.words, AbortSignal.timeout(10000));
      } catch {
        flash("what3words үйлчилгээ хариу өгсөнгүй.", "error");
        return;
      }
      if (!r.ok) {
        flash(r.message, "error");
        return;
      }
      setNotice(null);
      search.remember({ id: `w3w-${r.words}`, name: `///${r.words}`, detail: r.nearestPlace ?? "what3words", lat: r.lat, lng: r.lng });
      selectPoint({ lat: r.lat, lng: r.lng, title: `///${r.words}`, subtitle: r.nearestPlace ?? undefined }, "fly", 18);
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
    const zoom = item.kind === "settlement" ? 13 : item.kind === "street" ? 16 : 17;
    selectPoint({ lat: item.lat, lng: item.lng, title: item.name, subtitle: item.detail || undefined }, "fly", zoom);
  }

  function onSearchFocus() {
    search.setOpen(true);
    if (compact) sheet.setDetent("full");
  }

  function onSearchCancel() {
    search.setOpen(false);
    search.setText("");
    searchInputRef.current?.blur();
    if (compact) sheet.setDetent(selection ? "half" : "peek");
  }

  // Leaflet-ийн listener-үүд үргэлж хамгийн сүүлийн handler-ийг дуудна.
  const handlers = useRef<MapHandlers>({
    mapClick: () => {},
    fictionalPointClick: () => {},
    placeFocus: () => {},
    userDotClick: () => {},
    clear: () => {},
  });
  useEffect(() => {
    handlers.current = {
      mapClick: (lat, lng) => {
        if (!isInMongolia(lat, lng, 1)) {
          flash("Энэ цэг Монгол Улсын нутаг дэвсгэрээс гадуур байна.");
          return;
        }
        selectPoint({ lat, lng }, "click");
      },
      fictionalPointClick: (point, place) =>
        selectPoint(
          { lat: point.lat, lng: point.lng, title: point.name, subtitle: `${place.name}, жишээ өгөгдөл` },
          "click",
        ),
      placeFocus: ({ bounds, minZoom, maxZoom, center }) => {
        const m = mapRef.current;
        if (!m) return;
        // Хүрээг багтаах томруулалт, minZoom..maxZoom-д хязгаарлана (бүлгийн хувьд яг задрах түвшин).
        const occlusion = compact ? sheet.occlusion : 0;
        const fit = m.getBoundsZoom(bounds, false, L.point(64, 64 + occlusion));
        const zoom = Math.min(Math.max(fit, minZoom), maxZoom);
        flyToVisible(m, center ?? bounds.getCenter(), zoom, occlusion);
      },
      userDotClick: (p) => selectPoint({ lat: p.lat, lng: p.lng, title: "Миний байршил" }, "click"),
      clear: clearSelection,
    };
  });

  // --- Газрын зургийг үүсгэх / устгах ---
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const { map: instance, setBasemap: applyBasemap } = createMongoliaMap(container, {
      basemap: initialBasemapRef.current,
      zoomControl: true,
      scale: true,
    });
    const { compact: isCompact, occlusion } = latest.current;
    const side = isCompact ? 8 : 32;
    instance.fitBounds(mongoliaBounds(), {
      paddingTopLeft: [side, 24],
      paddingBottomRight: [side, occlusion + 24],
      animate: false,
    });
    instance.on("click", (e: L.LeafletMouseEvent) => {
      // Сүлжээ нээлттэй бол газрын зураг дээр дарахад зөвхөн хураана.
      if (pointsLayerRef.current?.collapseSpider()) return;
      handlers.current.mapClick(e.latlng.lat, e.latlng.lng);
    });

    mapRef.current = instance;
    applyBasemapRef.current = applyBasemap;
    setMap(instance);

    // React StrictMode dev горимд effect 2 удаа ажилладаг тул бүх resource-ийг цэвэрлэнэ.
    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      instance.remove();
      mapRef.current = null;
      applyBasemapRef.current = null;
      setMap(null);
      userDotRef.current = null;
      accuracyRef.current = null;
      pinRef.current = null;
    };
  }, []);

  // --- Дэвсгэр зураг ---
  useEffect(() => {
    if (!map) return;
    applyBasemapRef.current?.(basemap);
    writeBasemap(basemap);
  }, [map, basemap]);

  // --- Нийслэлийн дүүргүүд (нутаг) ---
  useEffect(() => {
    if (!map) return;
    const admin = addAdminLayers(map);
    adminLayersRef.current = admin;
    return () => {
      admin.remove();
      adminLayersRef.current = null;
    };
  }, [map]);

  useEffect(() => {
    const admin = adminLayersRef.current;
    if (!map || !admin) return;
    admin.setDistrictsVisible(adminLayers.districts);
  }, [map, adminLayers.districts]);

  // --- Жишээ (зохиомол) цэгүүд: бөөгнөрөл ба цэгүүд ---
  useEffect(() => {
    if (!map) return;
    const points = addPointsLayer(map, {
      pointClick: (point, place) => handlers.current.fictionalPointClick(point, place),
      circleClick: (target) => handlers.current.placeFocus(target),
    });
    pointsLayerRef.current = points;
    return () => {
      points.remove();
      pointsLayerRef.current = null;
    };
  }, [map]);

  useEffect(() => {
    const points = pointsLayerRef.current;
    if (!map || !points) return;
    points.setVisible(adminLayers.points);
  }, [map, adminLayers.points]);

  // --- URL-аас ирсэн анхны цэг (?lat=&lng=[&z=]) ---
  useEffect(() => {
    if (!map || !startPoint) return;
    const { compact: isCompact, halfHeight } = latest.current;
    // Самбарын хэмжээ хараахан хэмжигдээгүй байж болох тул дэлгэцийн хагасаар тооцно.
    const occluded = isCompact ? halfHeight || map.getSize().y * 0.5 : 0;
    map.setView([startPoint.lat, startPoint.lng], initialZoom ?? 15, { animate: false });
    if (occluded) map.panBy([0, occluded / 2], { animate: false });
    placePin(map, startPoint.lat, startPoint.lng);
  }, [map, startPoint, initialZoom, placePin]);

  // --- Гарын товчлол: "/" эсвэл Ctrl/⌘+K → хайлт, Esc → сонголт арилгах ---
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      const typing = !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
      if ((e.key === "/" && !typing) || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k")) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === "Escape" && !typing) {
        handlers.current.clear();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  // --- Fullscreen ---
  useEffect(() => {
    function onChange() {
      setIsFullscreen(document.fullscreenElement !== null && document.fullscreenElement === stageRef.current);
      mapRef.current?.invalidateSize();
    }
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  function toggleFullscreen() {
    const stage = stageRef.current;
    if (!stage) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
      return;
    }
    if (typeof stage.requestFullscreen !== "function") {
      flash("Энэ хөтөч бүтэн дэлгэцийн горимыг дэмжихгүй байна.", "error");
      return;
    }
    stage.requestFullscreen().catch(() => flash("Бүтэн дэлгэцийн горимд шилжиж чадсангүй.", "error"));
  }

  function resetView() {
    const m = mapRef.current;
    if (!m) return;
    const side = compact ? 8 : 32;
    m.fitBounds(mongoliaBounds(), {
      paddingTopLeft: [side, 24],
      paddingBottomRight: [side, (compact ? sheet.occlusion : 0) + 24],
      animate: !prefersReducedMotion(),
    });
  }

  // --- Геолокаци (зөвшөөрөлтэй) ---
  function handlePosition(pos: GeolocationPosition) {
    const m = mapRef.current;
    if (!m) return;
    const { latitude, longitude, accuracy } = pos.coords;
    if (!isInMongolia(latitude, longitude, 5)) {
      setUserPos(null);
      setGeoStatus("Таны байршил Монгол Улсын нутгаас гадуур байна.");
      return;
    }
    const here: L.LatLngTuple = [latitude, longitude];
    setUserPos({ lat: latitude, lng: longitude });

    let circle = accuracyRef.current;
    let dot = userDotRef.current;
    if (!circle || !dot) {
      circle = L.circle(here, { radius: accuracy, weight: 1, interactive: false, className: "osm-user-accuracy" }).addTo(m);
      const created = L.circleMarker(here, {
        radius: 8,
        weight: 3,
        fillOpacity: 1,
        bubblingMouseEvents: false,
        className: "osm-user-dot",
      }).addTo(m);
      created.on("click", () => {
        const p = created.getLatLng();
        handlers.current.userDotClick({ lat: p.lat, lng: p.lng });
      });
      dot = created;
      accuracyRef.current = circle;
      userDotRef.current = dot;
    } else {
      circle.setLatLng(here).setRadius(accuracy);
      dot.setLatLng(here);
    }

    if (!hasCenteredRef.current) {
      const { compact: isCompact, occlusion } = latest.current;
      flyToVisible(m, here, Math.max(m.getZoom(), 16), isCompact ? occlusion : 0);
      hasCenteredRef.current = true;
    }
    setGeoStatus(`Нарийвчлал ±${Math.round(accuracy)} м`);
  }

  function stopTracking() {
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    userDotRef.current?.remove();
    accuracyRef.current?.remove();
    userDotRef.current = null;
    accuracyRef.current = null;
    setTracking(false);
    setGeoStatus(null);
    setUserPos(null);
  }

  function handleGeoError(err: GeolocationPositionError) {
    if (err.code === err.PERMISSION_DENIED) stopTracking();
    setGeoStatus(GEO_ERRORS[err.code] ?? "Байршил авахад алдаа гарлаа.");
  }

  function startTracking() {
    if (watchIdRef.current !== null) return;
    if (!("geolocation" in navigator)) {
      flash("Энэ хөтөч байршил тодорхойлох боломжгүй.", "error");
      return;
    }
    if (!window.isSecureContext) {
      flash("Байршил зөвхөн https:// эсвэл localhost хаяг дээр ажиллана.", "error");
      return;
    }
    hasCenteredRef.current = false;
    setTracking(true);
    setGeoStatus("Байршлыг хайж байна…");
    watchIdRef.current = navigator.geolocation.watchPosition(handlePosition, handleGeoError, {
      enableHighAccuracy: true,
      maximumAge: 5000,
      timeout: 15000,
    });
  }

  function centerOnMe() {
    const m = mapRef.current;
    const dot = userDotRef.current;
    if (!m || !dot) return;
    flyToVisible(m, dot.getLatLng(), Math.max(m.getZoom(), 16), compact ? sheet.occlusion : 0);
  }

  return (
    <div
      ref={shellRef}
      className="osm-shell"
      style={{ "--sheet-occlusion": `${compact ? sheet.occlusion : 0}px` } as CSSProperties}
    >
      <div ref={stageRef} className="osm-stage">
        <div ref={containerRef} className="osm-map" role="region" aria-label="Монгол Улсын газрын зураг" />

        <div className="osm-controls" role="toolbar" aria-label="Газрын зургийн удирдлага" aria-orientation="vertical">
          <div className="osm-control-group">
            <ControlButton
              label={tracking ? "Байршил тогтоохыг зогсоох" : "Миний байршил"}
              pressed={tracking}
              onClick={tracking ? stopTracking : startTracking}
            >
              <IconLocate />
            </ControlButton>
            {tracking && userPos && (
              <ControlButton label="Миний байршил руу очих" onClick={centerOnMe}>
                <IconNavigate />
              </ControlButton>
            )}
          </div>
          <BasemapPicker value={basemap} onChange={setBasemap} />
          <div className="osm-control-group">
            <ControlButton label="Монгол Улсыг бүтнээр харах" onClick={resetView}>
              <IconFitBounds />
            </ControlButton>
            <ControlButton
              label={isFullscreen ? "Бүтэн дэлгэцээс гарах" : "Бүтэн дэлгэц"}
              pressed={isFullscreen}
              onClick={toggleFullscreen}
            >
              {isFullscreen ? <IconExitFullscreen /> : <IconFullscreen />}
            </ControlButton>
          </div>
        </div>

        <div className="osm-toasts" role="status" aria-live="polite">
          {geoStatus && (
            <p className="osm-toast">
              {tracking && userPos && <span className="osm-toast__pulse" aria-hidden="true" />}
              {geoStatus}
            </p>
          )}
          {notice && (
            <p className={`osm-toast ${notice.tone === "error" ? "osm-toast--error" : ""}`}>
              {notice.text}
              <button type="button" className="osm-toast__close" onClick={() => setNotice(null)} aria-label="Мэдэгдлийг хаах">
                <IconClose size={14} />
              </button>
            </p>
          )}
        </div>
      </div>

      <MapSidePanel
        compact={compact}
        sheet={sheet}
        panelRef={panelRef}
        headRef={headRef}
        search={search}
        searchInputRef={searchInputRef}
        onSearchFocus={onSearchFocus}
        onSearchCancel={onSearchCancel}
        onPick={handlePick}
        origin={userPos}
        selection={selection}
        onClearSelection={clearSelection}
        adminLayers={adminLayers}
        onToggleAdminLayer={(key, v) => setAdminLayers((prev) => ({ ...prev, [key]: v }))}
      />
    </div>
  );
}

function ControlButton({
  label,
  pressed,
  onClick,
  children,
}: {
  label: string;
  pressed?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button type="button" className="osm-control" onClick={onClick} aria-label={label} title={label} aria-pressed={pressed}>
      {children}
    </button>
  );
}
