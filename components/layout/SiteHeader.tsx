"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BrandMark, IconClose, IconMenu } from "../ui/icons";
import { SITE_NAME } from "../../lib/site";
import { ThemeToggle } from "../ui/ThemeSwitcher";

const NAV = [
  { href: "/", label: "Нүүр хуудас" },
  { href: "/map", label: "Газрын зураг" },
] as const;

function isActive(pathname: string | null, href: string): boolean {
  if (pathname === null) return false;
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

/** Цэсний хэрэгсэл. pathname = null үед (static fallback) идэвхтэй зүйлгүй харагдана. */
export function SiteHeaderBar({ pathname }: { pathname: string | null }) {
  // Гар утасны цэс зөвхөн нээсэн хуудсан дээрээ нээлттэй байна: хуудас солигдоход автоматаар хаагдана.
  const [openFor, setOpenFor] = useState<string | null>(null);
  const menuOpen = openFor !== null && openFor === pathname;

  useEffect(() => {
    if (!menuOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpenFor(null);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  return (
    <header className="sticky top-0 z-1100 border-b border-line bg-surface/90 backdrop-blur-md supports-[backdrop-filter]:bg-surface/80">
      <div className="mx-auto flex h-[calc(var(--header-h)-1px)] max-w-6xl items-center gap-6 px-4 sm:px-6">
        <Link href="/" className="flex min-w-0 items-center gap-2.5 rounded-lg" aria-label={`${SITE_NAME}, нүүр хуудас`}>
          <BrandMark />
          <span className="truncate font-display text-[15px] font-semibold tracking-[-0.01em] text-ink">
            {SITE_NAME}
          </span>
        </Link>

        <nav aria-label="Үндсэн цэс" className="hidden h-full lg:flex">
          <ul className="flex h-full items-stretch gap-1">
            {NAV.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <li key={item.href} className="flex">
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`relative flex items-center whitespace-nowrap px-3 text-[15px] transition-colors after:absolute after:inset-x-3 after:-bottom-px after:h-0.5 after:rounded-full ${
                      active
                        ? "font-medium text-ink after:bg-accent"
                        : "text-muted after:bg-transparent hover:text-ink"
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="ml-auto flex items-center gap-1.5">
          <ThemeToggle />
          <button
            type="button"
            className="inline-grid h-10 w-10 place-items-center rounded-full text-ink hover:bg-sunken lg:hidden"
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            aria-label={menuOpen ? "Цэс хаах" : "Цэс нээх"}
            onClick={() => setOpenFor(menuOpen ? null : (pathname ?? ""))}
          >
            {menuOpen ? <IconClose /> : <IconMenu />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav
          id="mobile-nav"
          aria-label="Үндсэн цэс"
          className="absolute inset-x-0 top-full border-b border-line bg-surface px-4 pt-2 pb-5 shadow-[0_18px_40px_-20px_rgb(0_0_0/0.45)] lg:hidden"
        >
          <ul className="flex flex-col">
            {NAV.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center justify-between border-b border-line py-3.5 text-[17px] ${
                      active ? "font-semibold text-ink" : "text-ink/80"
                    }`}
                  >
                    {item.label}
                    {active && <span className="h-2 w-2 rounded-full bg-accent" aria-hidden="true" />}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </header>
  );
}

export default function SiteHeader() {
  const pathname = usePathname();
  return <SiteHeaderBar pathname={pathname} />;
}
