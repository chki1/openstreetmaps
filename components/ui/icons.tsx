import type { ReactNode, SVGProps } from "react";

// Жижиг, шугаман дүрсүүд. Бүгд currentColor ашиглах тул текстийн өнгийг дагана.

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Icon({ size = 20, children, ...rest }: IconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {children}
    </svg>
  );
}

export function IconSearch(p: IconProps) {
  return (
    <Icon {...p}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m20 20-4.2-4.2" />
    </Icon>
  );
}

export function IconClose(p: IconProps) {
  return (
    <Icon {...p}>
      <path d="M6 6l12 12M18 6 6 18" />
    </Icon>
  );
}

export function IconMenu(p: IconProps) {
  return (
    <Icon {...p}>
      <path d="M4 7h16M4 12h16M4 17h16" />
    </Icon>
  );
}

export function IconPlus(p: IconProps) {
  return (
    <Icon {...p}>
      <path d="M12 5v14M5 12h14" />
    </Icon>
  );
}

/** Байршил тогтоох (crosshair). */
export function IconLocate(p: IconProps) {
  return (
    <Icon {...p}>
      <circle cx="12" cy="12" r="6.5" />
      <circle cx="12" cy="12" r="2" fill="currentColor" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
    </Icon>
  );
}

/** Миний байршил руу очих (навигацийн сум). */
export function IconNavigate(p: IconProps) {
  return (
    <Icon {...p}>
      <path d="M20 4 4 11l7 2 2 7 7-16Z" />
    </Icon>
  );
}

/** Бүх цэгийг харуулах анхны байрлал. */
export function IconFitBounds(p: IconProps) {
  return (
    <Icon {...p}>
      <path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4" />
      <circle cx="12" cy="12" r="2.5" />
    </Icon>
  );
}

export function IconFullscreen(p: IconProps) {
  return (
    <Icon {...p}>
      <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
    </Icon>
  );
}

export function IconExitFullscreen(p: IconProps) {
  return (
    <Icon {...p}>
      <path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5" />
    </Icon>
  );
}

export function IconExternal(p: IconProps) {
  return (
    <Icon {...p}>
      <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
    </Icon>
  );
}

export function IconMap(p: IconProps) {
  return (
    <Icon {...p}>
      <path d="m9 4-5 2v14l5-2 6 2 5-2V4l-5 2-6-2Z" />
      <path d="M9 4v14M15 6v14" />
    </Icon>
  );
}

export function IconUpload(p: IconProps) {
  return (
    <Icon {...p}>
      <path d="M12 16V4M7 9l5-5 5 5" />
      <path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
    </Icon>
  );
}

export function IconInfo(p: IconProps) {
  return (
    <Icon {...p}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5.5M12 7.6v.1" />
    </Icon>
  );
}

export function IconLayers(p: IconProps) {
  return (
    <Icon {...p}>
      <path d="m12 3.5 8.5 4.6L12 12.7 3.5 8.1 12 3.5Z" />
      <path d="m3.5 12.4 8.5 4.6 8.5-4.6M3.5 16.4l8.5 4.6 8.5-4.6" />
    </Icon>
  );
}

export function IconShare(p: IconProps) {
  return (
    <Icon {...p}>
      <path d="M12 3.5v11M8 7.5l4-4 4 4" />
      <path d="M7 10.5H6a1.5 1.5 0 0 0-1.5 1.5v7A1.5 1.5 0 0 0 6 20.5h12a1.5 1.5 0 0 0 1.5-1.5v-7a1.5 1.5 0 0 0-1.5-1.5h-1" />
    </Icon>
  );
}

export function IconCopy(p: IconProps) {
  return (
    <Icon {...p}>
      <rect x="8.5" y="8.5" width="11" height="11" rx="2" />
      <path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5" />
    </Icon>
  );
}

export function IconCheck(p: IconProps) {
  return (
    <Icon {...p}>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </Icon>
  );
}

export function IconDirections(p: IconProps) {
  return (
    <Icon {...p}>
      <path d="M12 2.8 21.2 12 12 21.2 2.8 12 12 2.8Z" />
      <path d="M9.5 14.5V12a1 1 0 0 1 1-1h4.5M13 8.8l2.2 2.2-2.2 2.2" />
    </Icon>
  );
}

export function IconClock(p: IconProps) {
  return (
    <Icon {...p}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </Icon>
  );
}

export function IconPin(p: IconProps) {
  return (
    <Icon {...p}>
      <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" />
      <circle cx="12" cy="10" r="2.3" />
    </Icon>
  );
}

export function IconCity(p: IconProps) {
  return (
    <Icon {...p}>
      <path d="M4.5 20.5V9.5l5-3v14M9.5 20.5v-16l6.5 3v13M16 20.5v-9l3.5 2v7M3 20.5h18" />
    </Icon>
  );
}

export function IconRoad(p: IconProps) {
  return (
    <Icon {...p}>
      <path d="M8 3.5 5 20.5M16 3.5l3 17M12 4.5v2.5M12 10.5V13M12 16.5V19" />
    </Icon>
  );
}

export function IconMountain(p: IconProps) {
  return (
    <Icon {...p}>
      <path d="m2.5 19.5 7-12 4.2 7 2.3-3.5 5.5 8.5h-19Z" />
    </Icon>
  );
}

export function IconCloud(p: IconProps) {
  return (
    <Icon {...p}>
      <path d="M7.5 18.5h9.5a4 4 0 0 0 .5-7.97A6 6 0 0 0 6.3 9.7a4.4 4.4 0 0 0 1.2 8.8Z" />
    </Icon>
  );
}

export function IconRadar(p: IconProps) {
  return (
    <Icon {...p}>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="1" fill="currentColor" />
    </Icon>
  );
}

/** Тархсан цэгүүд (жишээ цэгийн давхарга). */
export function IconScatter(p: IconProps) {
  return (
    <Icon {...p}>
      <circle cx="7" cy="8" r="2.5" />
      <circle cx="16.5" cy="7" r="2" />
      <circle cx="12" cy="16.5" r="3" />
    </Icon>
  );
}

export function IconGlobe(p: IconProps) {
  return (
    <Icon {...p}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17M12 3.5c2.4 2.4 3.5 5.2 3.5 8.5s-1.1 6.1-3.5 8.5c-2.4-2.4-3.5-5.2-3.5-8.5s1.1-6.1 3.5-8.5Z" />
    </Icon>
  );
}

export function IconSun(p: IconProps) {
  return (
    <Icon {...p}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" />
    </Icon>
  );
}

export function IconMoon(p: IconProps) {
  return (
    <Icon {...p}>
      <path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10Z" />
    </Icon>
  );
}

export function IconAuto(p: IconProps) {
  return (
    <Icon {...p}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 3.5a8.5 8.5 0 0 1 0 17Z" fill="currentColor" stroke="none" />
    </Icon>
  );
}

/** Сайтын тэмдэг: анхааруулгын гурвалжин. */
/** Бүхээгийн суурь, утасны бараан хэсэг: логоны өнгөнөөс 35% бараан. */
const BOOTH_SHADE = "color-mix(in srgb, currentColor 65%, #000)";

/**
 * Сайтын лого: цэнхэр утасны бүхээг (энгийн, ерөнхий хэлбэр). Холбоос өөрөө нэртэй тул aria-hidden.
 * Өнгө нь --booth (цайвар #007AFF, харанхуй #0A84FF) тул сэдэвтэй хамт солигдоно.
 * Табын жижиг хувилбар нь app/icon.svg (16 px-д уншигдахаар хялбаршуулсан).
 */
export function BrandMark({ className = "" }: { className?: string }) {
  return (
    <svg className={`h-8 w-8 shrink-0 text-booth ${className}`} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <rect x="5" y="27" width="22" height="3" rx="1" style={{ fill: BOOTH_SHADE }} />
      <path d="M7 27.5V8.5C7 6.2 9.5 4.5 16 4.5S25 6.2 25 8.5V27.5Z" fill="currentColor" />
      <rect x="9" y="8" width="14" height="4" rx="1" fill="#fff6e5" />
      <path d="M13.3 11c0-1.9 5.4-1.9 5.4 0" fill="none" style={{ stroke: BOOTH_SHADE }} strokeWidth="1.1" strokeLinecap="round" />
      <rect x="12.3" y="10.3" width="2.2" height="1.1" rx=".5" style={{ fill: BOOTH_SHADE }} />
      <rect x="17.5" y="10.3" width="2.2" height="1.1" rx=".5" style={{ fill: BOOTH_SHADE }} />
      <g fill="#fff6e5">
        {[14, 17.4, 20.8].map((y) =>
          [10.5, 14.5, 18.5].map((x) => <rect key={`${x}-${y}`} x={x} y={y} width="3" height="2.6" rx=".4" />),
        )}
      </g>
    </svg>
  );
}
