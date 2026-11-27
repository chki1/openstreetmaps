"use client";

import { useEffect, useRef, useState } from "react";
import { IconLayers } from "../ui/icons";
import { BASEMAPS, BASEMAP_IDS, type BasemapId } from "./mapSetup";

/** Газрын зургийн дэвсгэр сонгох товч ба жижиг цонх. */
export default function BasemapPicker({ value, onChange }: { value: BasemapId; onChange: (id: BasemapId) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointer(e: PointerEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <div className="osm-control-group">
        <button
          type="button"
          className="osm-control"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label="Газрын зургийн төрөл"
          title="Газрын зургийн төрөл"
          onClick={() => setOpen((v) => !v)}
        >
          <IconLayers />
        </button>
      </div>
      {open && (
        <div
          role="dialog"
          aria-label="Газрын зургийн төрөл"
          className="absolute top-0 right-[calc(100%+10px)] w-[min(19rem,calc(100vw-5.5rem))] rounded-2xl border border-line bg-surface p-2 shadow-[0_18px_40px_-18px_rgb(0_0_0/0.5)]"
        >
          <p className="px-1.5 pt-1 pb-2 text-[13px] font-medium text-muted">Газрын зураг</p>
          <div role="radiogroup" aria-label="Газрын зургийн төрөл" className="grid grid-cols-3 gap-1.5">
            {BASEMAP_IDS.map((id) => {
              const def = BASEMAPS[id];
              const selected = id === value;
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => {
                    onChange(id);
                    setOpen(false);
                  }}
                  className={`flex flex-col gap-1.5 rounded-xl p-1.5 text-left transition-colors hover:bg-sunken ${
                    selected ? "ring-2 ring-accent" : "ring-1 ring-line"
                  }`}
                >
                  <span
                    className={`block aspect-square w-full rounded-lg bg-sunken bg-cover bg-center ${
                    def.photo ? "" : "osm-tile-preview--invertible"
                  }`}
                    style={{ backgroundImage: `url(${def.preview})` }}
                    aria-hidden="true"
                  />
                  <span className="px-0.5 pb-0.5 text-[13px] leading-tight font-medium text-ink">{def.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
