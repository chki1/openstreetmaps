"use client";

import type { RefObject } from "react";
import type { LatLng } from "../../lib/geo/mongolia";
import { AIMAG_CENTERS } from "../../lib/geo/places";
import { UB_DISTRICTS } from "../../lib/geo/ub-districts";
import { formatCount } from "../../lib/risk/format";
import { CATEGORY_LABELS, LEVEL_COLORS, LEVEL_LABELS } from "../../lib/risk/labels";
import { RISK_CATEGORIES, RISK_LEVELS, type RiskCategory, type RiskRecord } from "../../lib/risk/types";
import { CategoryGlyph } from "../risk/CategoryGlyph";
import { IconClose, IconMap, IconPin, IconSearch } from "../ui/icons";
import PlaceCard from "./PlaceCard";
import RiskCard from "./RiskCard";
import SearchResults from "./SearchResults";
import type { AdminLayerState, LayerState, MapSelection } from "./types";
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
  onSelectRisk: (r: RiskRecord) => void;
  records: RiskRecord[];
  layers: LayerState;
  categoryCounts: Record<RiskCategory, number>;
  onToggleLayer: (category: RiskCategory, value: boolean) => void;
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
  onSelectRisk,
  records,
  layers,
  categoryCounts,
  onToggleLayer,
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
          <p className="osm-panel__title">Эрсдэлийн зураг</p>
          <p className="osm-panel__count">{formatCount(records.length)} бүртгэл</p>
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
              aria-label="Газар, хаяг, what3words эсвэл бүртгэлээр хайх"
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
            {selection?.kind === "point" && (
              <PlaceCard
                key={`${selection.lat},${selection.lng}`}
                point={selection}
                records={records}
                onClose={onClearSelection}
                onSelectRisk={onSelectRisk}
              />
            )}
            {selection?.kind === "risk" && (
              <RiskCard key={selection.record.id} record={selection.record} onClose={onClearSelection} />
            )}
            {!selection && (
              <div className="osm-hint">
                <span className="osm-hint__icon" aria-hidden="true">
                  <IconPin size={18} />
                </span>
                <p>
                  Газрын зураг дээр дурын цэгт дарж хаяг, what3words, өндөршил, цаг агаарыг харна.
                  {!compact && (
                    <>
                      {" "}
                      <kbd className="osm-kbd">/</kbd> товчоор хайлт руу шилжинэ.
                    </>
                  )}
                </p>
              </div>
            )}
            <LayersSection
              layers={layers}
              categoryCounts={categoryCounts}
              onToggleLayer={onToggleLayer}
              records={records}
              adminLayers={adminLayers}
              onToggleAdminLayer={onToggleAdminLayer}
            />
          </>
        )}
      </div>
    </aside>
  );
}

const ADMIN_LAYERS: { key: keyof AdminLayerState; label: string; count: number; icon: typeof IconPin }[] = [
  { key: "centers", label: "Аймгийн төвүүд, нийслэл", count: AIMAG_CENTERS.length, icon: IconPin },
  { key: "districts", label: "Нийслэлийн дүүргүүд", count: UB_DISTRICTS.length, icon: IconMap },
];

function LayersSection({
  layers,
  categoryCounts,
  onToggleLayer,
  records,
  adminLayers,
  onToggleAdminLayer,
}: Pick<
  MapSidePanelProps,
  "layers" | "categoryCounts" | "onToggleLayer" | "records" | "adminLayers" | "onToggleAdminLayer"
>) {
  return (
    <section className="osm-section" aria-labelledby="osm-layers-heading">
      <div className="osm-section__head">
        <h2 id="osm-layers-heading" className="osm-section__title">
          Давхарга
        </h2>
      </div>
      <ul className="osm-layers osm-layers--admin" aria-label="Засаг захиргаа">
        {ADMIN_LAYERS.map(({ key, label, count, icon: Icon }) => (
          <li key={key}>
            <label className="osm-layer">
              <span className="osm-layer__glyph">
                <Icon size={15} />
              </span>
              <span className="osm-layer__name">{label}</span>
              <span className="osm-layer__count">{formatCount(count)}</span>
              <input
                type="checkbox"
                role="switch"
                className="osm-switch"
                checked={adminLayers[key]}
                onChange={(e) => onToggleAdminLayer(key, e.target.checked)}
              />
            </label>
          </li>
        ))}
      </ul>
      {records.length === 0 && (
        <p className="osm-note">Эрсдлийн бүртгэл холбогдоогүй тул эдгээр давхарга одоогоор хоосон байна.</p>
      )}
      <ul className="osm-layers">
        {RISK_CATEGORIES.map((c) => (
          <li key={c}>
            <label className="osm-layer">
              <span className="osm-layer__glyph">
                <CategoryGlyph category={c} size={15} />
              </span>
              <span className="osm-layer__name">{CATEGORY_LABELS[c]}</span>
              <span className="osm-layer__count">{formatCount(categoryCounts[c])}</span>
              <input
                type="checkbox"
                role="switch"
                className="osm-switch"
                checked={layers[c]}
                onChange={(e) => onToggleLayer(c, e.target.checked)}
              />
            </label>
          </li>
        ))}
      </ul>
      <p className="osm-note osm-note--legend">Дүрс нь эрсдлийн төрлийг, өнгө нь түвшинг заана.</p>
      <ul className="osm-levels" aria-label="Эрсдлийн түвшин">
        {RISK_LEVELS.map((l) => (
          <li key={l} className="osm-level">
            <span className="osm-level__dot" style={{ background: LEVEL_COLORS[l] }} aria-hidden="true" />
            {LEVEL_LABELS[l]}
          </li>
        ))}
      </ul>
    </section>
  );
}
