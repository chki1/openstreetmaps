"use client";

import type { RefObject } from "react";
import type { CSSProperties } from "react";
import { formatCount } from "../../lib/format";
import { FICTIONAL_POINTS } from "../../lib/geo/fictional-points";
import type { LatLng } from "../../lib/geo/mongolia";
import { RANK_STEPS } from "../../lib/geo/point-ranks";
import { UB_DISTRICTS } from "../../lib/geo/ub-districts";
import { Switch } from "../ui/Switch";
import { IconClose, IconMap, IconPin, IconScatter, IconSearch } from "../ui/icons";
import PlaceCard from "./PlaceCard";
import SearchResults from "./SearchResults";
import type { AdminLayerState, MapSelection } from "./types";
import type { MapSearch, SearchItem } from "./useMapSearch";
import type { SheetApi } from "./useSheet";

export type MapSidePanelProps = {
  compact: boolean;
  sheet: SheetApi;
  panelRef: RefObject<HTMLElement | null>;
  headRef: RefObject<HTMLDivElement | null>;
  search: MapSearch;
  searchInputRef: RefObject<HTMLInputElement | null>;
  onSearchFocus: () => void;
  onSearchCancel: () => void;
  onPick: (item: SearchItem) => void;
  origin: LatLng | null;
  selection: MapSelection | null;
  onClearSelection: () => void;
  adminLayers: AdminLayerState;
  onToggleAdminLayer: (key: keyof AdminLayerState, value: boolean) => void;
};

export default function MapSidePanel({
  compact,
  sheet,
  panelRef,
  headRef,
  search,
  searchInputRef,
  onSearchFocus,
  onSearchCancel,
  onPick,
  origin,
  selection,
  onClearSelection,
  adminLayers,
  onToggleAdminLayer,
}: MapSidePanelProps) {
  const collapsed = compact && sheet.detent === "peek";
  const searching = search.open;

  return (
    <aside
      ref={panelRef}
      className="osm-panel"
      style={sheet.style}
      data-dragging={sheet.dragging ? "" : undefined}
      aria-label="Газрын зургийн самбар"
    >
      {compact && (
        <button
          type="button"
          className="osm-panel__handle"
          {...sheet.dragHandlers}
          onClick={sheet.onHandleClick}
          aria-controls="osm-panel-body"
          aria-expanded={!collapsed}
          aria-label={collapsed ? "Самбарыг дэлгэх" : sheet.detent === "full" ? "Самбарыг хураах" : "Самбарыг бүтэн дэлгэх"}
        >
          <span className="osm-panel__grabber" aria-hidden="true" />
        </button>
      )}

      <div ref={headRef} className="osm-panel__head">
        <div className="osm-panel__titlebar" {...(compact ? sheet.dragHandlers : {})}>
          <p className="osm-panel__title">Газрын зураг</p>
        </div>

        <div className="osm-search-row">
          <div className="osm-search">
            <IconSearch size={18} className="osm-search__icon" />
            <input
              ref={searchInputRef}
              type="search"
              className="osm-search__input"
              role="combobox"
              aria-expanded={searching}
              aria-controls={search.listboxId}
              aria-autocomplete="list"
              aria-activedescendant={searching && search.activeIndex >= 0 ? search.optionId(search.activeIndex) : undefined}
              aria-label="Газар, хаяг эсвэл what3words хаягаар хайх"
              placeholder="Газар, хаяг, ///3.үгт.хаяг"
              value={search.query}
              onChange={(e) => search.setQuery(e.target.value)}
              onFocus={onSearchFocus}
              onKeyDown={(e) => search.onKeyDown(e, onPick)}
              maxLength={200}
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="search"
            />
            {search.query ? (
              <button
                type="button"
                className="osm-search__clear"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  search.setQuery("");
                  searchInputRef.current?.focus();
                }}
                aria-label="Хайлтыг цэвэрлэх"
              >
                <IconClose size={16} />
              </button>
            ) : (
              !compact && (
                <kbd className="osm-search__kbd" title="Хайлт руу шилжих товч">
                  /
                </kbd>
              )
            )}
          </div>
          {searching && (
            <button type="button" className="osm-search__cancel" onClick={onSearchCancel}>
              Болих
            </button>
          )}
        </div>
      </div>

      <div id="osm-panel-body" className="osm-panel__body" inert={collapsed}>
        {searching ? (
          <SearchResults search={search} onPick={onPick} origin={origin} />
        ) : (
          <>
            {selection && (
              <PlaceCard key={`${selection.lat},${selection.lng}`} point={selection} onClose={onClearSelection} />
            )}
            {!selection && (
              <div className="osm-hint">
                <span className="osm-hint__icon" aria-hidden="true">
                  <IconPin size={18} />
                </span>
                <p>
                  Дурын цэгт дарвал хаяг, өндөршил, цаг агаар гарна.
                  {adminLayers.points && " Өнгөт тойрог дээр дарвал тухайн газар руу ойртоно."}
                  {!compact && (
                    <>
                      {" "}
                      <kbd className="osm-kbd">/</kbd> товчоор хайлт руу шилжинэ.
                    </>
                  )}
                </p>
              </div>
            )}
            <LayersSection adminLayers={adminLayers} onToggleAdminLayer={onToggleAdminLayer} />
          </>
        )}
      </div>
    </aside>
  );
}

const ADMIN_LAYERS: { key: keyof AdminLayerState; label: string; count: number; icon: typeof IconPin }[] = [
  { key: "districts", label: "Нийслэлийн дүүргүүд", count: UB_DISTRICTS.length, icon: IconMap },
  { key: "points", label: "Жишээ цэгүүд", count: FICTIONAL_POINTS.length, icon: IconScatter },
];

/** Жишээ цэгийн өнгөний тайлбар: 6 шат шараас нил ягаан хүртэл (lib/geo/point-ranks.ts). */
function PointsLegend() {
  return (
    <div className="osm-legend">
      <p id="osm-legend-heading" className="osm-legend__title">
        Цэгийн тоо
      </p>
      <ol className="osm-legend__scale" aria-labelledby="osm-legend-heading">
        {RANK_STEPS.map((step) => (
          <li key={step.label} className="osm-legend__step">
            <span className="osm-legend__swatch" style={{ "--swatch": step.color } as CSSProperties} aria-hidden="true" />
            <span className="osm-legend__label">{step.label}</span>
          </li>
        ))}
      </ol>
      <p className="osm-legend__note">
        Тойргийн өнгө, тоо нь доторх цэгийн тоог заана: холоос харахад аймаг, дүүргээр нь, ойртуулахад
        ойрхон байгаа цэгүүдийг нэгтгэнэ. Өгөгдөл зохиомол.
      </p>
    </div>
  );
}

function LayersSection({ adminLayers, onToggleAdminLayer }: Pick<MapSidePanelProps, "adminLayers" | "onToggleAdminLayer">) {
  return (
    <section className="osm-section" aria-labelledby="osm-layers-heading">
      <div className="osm-section__head">
        <h2 id="osm-layers-heading" className="osm-section__title">
          Давхарга
        </h2>
      </div>
      <ul className="osm-layers" aria-label="Газрын зургийн давхарга">
        {ADMIN_LAYERS.map(({ key, label, count, icon: Icon }) => (
          <li key={key}>
            <div
              className="osm-layer"
              onClick={(e) => {
                if ((e.target as HTMLElement).closest(".osm-switch")) return;
                onToggleAdminLayer(key, !adminLayers[key]);
              }}
            >
              <span className="osm-layer__glyph">
                <Icon size={15} />
              </span>
              <span className="osm-layer__name">{label}</span>
              <span className="osm-layer__count">{formatCount(count)}</span>
              <Switch
                checked={adminLayers[key]}
                onCheckedChange={(v) => onToggleAdminLayer(key, v)}
                label={label}
              />
            </div>
            {key === "points" && adminLayers.points && <PointsLegend />}
          </li>
        ))}
      </ul>
    </section>
  );
}
