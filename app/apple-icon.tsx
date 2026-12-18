import { ImageResponse } from "next/og";

// iOS-ийн нүүр дэлгэцийн дүрс: цэнхэр утасны бүхээг (BrandMark-тай ижил хэлбэр).
// Зураг тул сэдвийг дагахгүй; цайвар горимын #007AFF-г авна.
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

const BLUE = "#007aff";
const SHADE = "#004fa6"; // BLUE-ээс 35% бараан (BrandMark-ийн color-mix-тэй ижил)
const CREAM = "#fff6e5";

export default function AppleIcon() {
  const windows = [14, 17.4, 20.8].flatMap((y) => [10.5, 14.5, 18.5].map((x) => ({ x, y })));
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: CREAM }}>
        <svg width="132" height="132" viewBox="0 0 32 32">
          <rect x="5" y="27" width="22" height="3" rx="1" fill={SHADE} />
          <path d="M7 27.5V8.5C7 6.2 9.5 4.5 16 4.5S25 6.2 25 8.5V27.5Z" fill={BLUE} />
          <rect x="9" y="8" width="14" height="4" rx="1" fill={CREAM} />
          <path d="M13.3 11c0-1.9 5.4-1.9 5.4 0" fill="none" stroke={SHADE} strokeWidth="1.1" strokeLinecap="round" />
          <rect x="12.3" y="10.3" width="2.2" height="1.1" rx=".5" fill={SHADE} />
          <rect x="17.5" y="10.3" width="2.2" height="1.1" rx=".5" fill={SHADE} />
          {windows.map(({ x, y }) => (
            <rect key={`${x}-${y}`} x={x} y={y} width="3" height="2.6" rx=".4" fill={CREAM} />
          ))}
        </svg>
      </div>
    ),
    size,
  );
}
