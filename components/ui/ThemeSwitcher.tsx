"use client";

import { useState, useSyncExternalStore } from "react";
import { DARK_QUERY, THEME_STORAGE_KEY as STORAGE_KEY } from "../../lib/theme";

// Цайвар / харанхуй горим солих нэг товч. Анх системийн тохиргоог дагана; товч дарахад сонголт
// localStorage-д хадгалагдаж, app/layout.tsx-ийн inline script нь хуудас зурагдахаас өмнө <html data-theme>-г тохируулна.

type ThemePref = "system" | "light" | "dark";
type Theme = "light" | "dark";

const listeners = new Set<() => void>();

function parsePref(v: string | null | undefined): ThemePref {
  return v === "light" || v === "dark" ? v : "system";
}

function readTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function apply(pref: ThemePref) {
  const dark = pref === "dark" || (pref === "system" && window.matchMedia(DARK_QUERY).matches);
  const root = document.documentElement;
  root.dataset.themePref = pref;
  root.dataset.theme = dark ? "dark" : "light";
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  const mq = window.matchMedia(DARK_QUERY);
  const onSystem = () => {
    if (parsePref(document.documentElement.dataset.themePref) === "system") apply("system");
    onChange();
  };
  const onStorage = (e: StorageEvent) => {
    if (e.key !== STORAGE_KEY) return;
    apply(parsePref(e.newValue));
    onChange();
  };
  mq.addEventListener("change", onSystem);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    mq.removeEventListener("change", onSystem);
    window.removeEventListener("storage", onStorage);
  };
}

function setThemePref(pref: ThemePref) {
  try {
    window.localStorage.setItem(STORAGE_KEY, pref);
  } catch {
    // Хадгалж чадахгүй бол зөвхөн энэ хуудсанд хэрэгжинэ.
  }
  apply(pref);
  for (const l of listeners) l();
}

/** Одоо харагдаж буй горим (системийн дагуу байсан ч бодит утга). */
function useTheme(): Theme {
  return useSyncExternalStore(subscribe, readTheme, () => "light");
}

/** Нарны дүрстэй товч: дарах бүрт нар эргэж, цайвар ↔ харанхуй горим солигдоно. */
export function ThemeToggle() {
  const dark = useTheme() === "dark";
  // Дарах бүрт хагас эргэнэ (8 цацрагтай тул эцсийн байрлал ижил харагдана).
  const [turns, setTurns] = useState(0);

  return (
    <button
      type="button"
      aria-pressed={dark}
      aria-label="Харанхуй горим"
      title={dark ? "Цайвар горимд шилжих" : "Харанхуй горимд шилжих"}
      onClick={() => {
        setTurns((t) => t + 1);
        setThemePref(dark ? "light" : "dark");
      }}
      className="inline-grid h-9 w-9 place-items-center rounded-full text-ink transition-colors hover:bg-sunken"
    >
      <svg
        width={20}
        height={20}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        strokeLinecap="round"
        aria-hidden="true"
        className="transition-transform duration-500 ease-[cubic-bezier(0.3,1.3,0.5,1)]"
        style={{ transform: `rotate(${turns * 180}deg)` }}
      >
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" />
      </svg>
    </button>
  );
}
