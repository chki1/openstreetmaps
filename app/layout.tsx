import type { Metadata, Viewport } from "next";
import { Golos_Text, Unbounded } from "next/font/google";
import { Suspense } from "react";
import SiteHeader, { SiteHeaderBar } from "../components/layout/SiteHeader";
import { SITE_NAME } from "../lib/site";
import { THEME_INIT_SCRIPT } from "../lib/theme";
import "./globals.css";
import { Analytics } from "@vercel/analytics/next"

// Монгол кирилл үсгийн Ө, Ү нь "cyrillic-ext" дэд олонлогт байдаг тул хоёуланг нь ачаална.
const golos = Golos_Text({
  variable: "--font-golos",
  subsets: ["cyrillic", "cyrillic-ext", "latin"],
});

const unbounded = Unbounded({
  variable: "--font-unbounded",
  subsets: ["cyrillic", "cyrillic-ext", "latin"],
});

export const metadata: Metadata = {
  title: {
    default: SITE_NAME,
    template: `%s · ${SITE_NAME}`,
  },
  description:
    "Монгол Улсын газрын зураг: нийслэлийн дүүргүүд, газар ба хаягийн хайлт, дурын цэгийн хаяг, өндөршил, цаг агаар.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // data-theme-г inline script hydration-оос өмнө тохируулдаг тул зөрүүг React-д мэдээлэхгүй.
    <html lang="mn" className={`${golos.variable} ${unbounded.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        {/* Хуудас зурагдахаас өмнө сэдвийг тохируулж, цайвар/харанхуй хооронд анивчихаас сэргийлнэ. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col">
        <a
          href="#main"
          className="sr-only z-2000 rounded-full bg-accent px-4 py-2 text-sm font-medium text-accent-ink focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          Үндсэн агуулга руу шилжих
        </a>
        <Suspense fallback={<SiteHeaderBar pathname={null} />}>
          <SiteHeader />
        </Suspense>
        <div id="main" className="flex flex-1 flex-col">
          {children}
        </div>
      </body>
    </html>
  );
}
