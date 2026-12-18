"use client";

import { useId, useSyncExternalStore } from "react";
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
  syncThemeColor(dark);
}

// Хөтчийн дээд хэсгийн өнгийг (Safari/iOS) гараар сонгосон горимтой тааруулна.
function syncThemeColor(dark: boolean) {
  for (const m of document.querySelectorAll('meta[name="theme-color"]')) {
    m.setAttribute("content", dark ? "#000000" : "#ffffff");
  }
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  syncThemeColor(readTheme() === "dark");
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

// Шилжилт явагдаж байхад дарилтыг үл тооно.
let switching = false;

/** Горим солих: товчноос тойрог тэлж шинэ сэдвийг ил гаргана; reduced-motion үед шууд солино. */
function switchTheme(pref: ThemePref, origin: HTMLElement | null) {
  if (switching) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    setThemePref(pref);
    return;
  }
  const root = document.documentElement;
  if (typeof document.startViewTransition !== "function") {
    // View Transition дэмжээгүй хөтөч: 250 ms-ийн өнгөний уусалт.
    switching = true;
    root.classList.add("theme-fade");
    setThemePref(pref);
    window.setTimeout(() => {
      root.classList.remove("theme-fade");
      switching = false;
    }, 300);
    return;
  }
  const rect = origin?.getBoundingClientRect();
  const x = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
  const y = rect ? rect.top + rect.height / 2 : window.innerHeight / 2;
  const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  switching = true;
  root.classList.add("theme-vt");
  const vt = document.startViewTransition(() => setThemePref(pref));
  vt.ready
    .then(() => {
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 650, easing: "cubic-bezier(0.32, 0.72, 0, 1)", pseudoElement: "::view-transition-new(root)" },
      );
    })
    .catch(() => {});
  vt.finished
    .catch(() => {})
    .finally(() => {
      root.classList.remove("theme-vt");
      switching = false;
    });
}

/**
 * Нар ↔ сар дүрстэй товч. Дарахад шинэ сэдэв товчны төвөөс тойрог хэлбэрээр тэлж дэлгэцийг дүүргэнэ,
 * дүрс нь нараас хавирган сар болж хувирна (дүрсийг зөвхөн CSS <html data-theme>-ээр удирдана).
 * prefers-reduced-motion үед хөдөлгөөнгүйгээр шууд солигдоно.
 */
export function ThemeToggle() {
  const dark = useTheme() === "dark";
  const maskId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const label = dark ? "Цайвар горимд шилжих" : "Харанхуй горимд шилжих";

  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={(e) => {
        const btn = e.currentTarget;
        if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
          btn.animate([{ transform: "scale(0.92)" }, { transform: "scale(1.05)" }, { transform: "scale(1)" }], {
            duration: 420,
            easing: "cubic-bezier(0.32, 0.72, 0, 1)",
          });
        }
        switchTheme(dark ? "light" : "dark", btn);
      }}
      className="theme-toggle inline-grid h-9 w-9 place-items-center rounded-full text-ink hover:bg-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <svg width={20} height={20} viewBox="0 0 24 24" aria-hidden="true" className="theme-icon">
        <mask id={maskId}>
          <rect width="24" height="24" fill="#fff" />
          <circle className="theme-icon__cut" cx="17" cy="7" r="7" fill="#000" />
        </mask>
        <circle className="theme-icon__body" cx="12" cy="12" r="9" fill="currentColor" mask={`url(#${maskId})`} />
        <path
          className="theme-icon__rays"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinecap="round"
          d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"
        />
      </svg>
    </button>
  );
}
