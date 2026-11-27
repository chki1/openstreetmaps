import Link from "next/link";
import PlaceGuide, { type DistrictLink } from "../components/home/PlaceGuide";
import { IconMap, IconSearch } from "../components/ui/icons";
import { UB_DISTRICTS } from "../lib/geo/ub-districts";

export const metadata = { title: "Нүүр хуудас" };

// Дүүргийн хилийн өгөгдөл том тул зөвхөн нэр, нэрийн цэгийг нь client руу дамжуулна.
const DISTRICTS: DistrictLink[] = UB_DISTRICTS.map((d) => ({ id: d.id, name: d.name, lat: d.label.lat, lng: d.label.lng }));

const HERO_FACTS = [
  ["21", "аймаг"],
  ["1", "нийслэл"],
  ["9", "дүүрэг"],
] as const;

export default function HomePage() {
  return (
    <main className="flex flex-col">
      <Hero />
      <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        <PlaceGuide districts={DISTRICTS} />
      </div>
    </main>
  );
}

function Hero() {
  return (
    <section className="relative isolate overflow-hidden border-b border-line bg-night text-white">
      <div className="graticule absolute inset-0 -z-10" aria-hidden="true" />
      <div className="mx-auto max-w-6xl px-4 pt-12 pb-14 sm:px-6 sm:pt-16 sm:pb-16">
        <div className="max-w-2xl">
          <h1 className="font-display text-[clamp(2rem,5vw,3.1rem)] leading-[1.1] font-medium tracking-[-0.015em] text-balance">
            Монгол орны аймаг, хотуудын мэдээлэл
          </h1>
          <p className="mt-5 max-w-[52ch] text-[17px] leading-relaxed text-white/75">
            Аймгийн төв бүр болон нийслэл Улаанбаатарын байршил, далайн түвшнээс дээш өндөр, нийслэлээс авто замын
            зай, товч түүхийг нэг дороос харна.
          </p>

          {/* GET форм: JavaScript-гүй ч ажиллана. Газрын зураг хайлтын саналтайгаар нээгдэнэ. */}
          <form action="/map" method="get" role="search" className="mt-8">
            <label htmlFor="hero-search" className="sr-only">
              Газар, хот эсвэл хаяг хайх
            </label>
            <div className="flex items-center gap-2 rounded-full bg-white p-1.5 pl-5 shadow-[0_20px_50px_-20px_rgb(0_0_0/0.6)] ring-1 ring-white/20 focus-within:ring-4 focus-within:ring-white/30">
              <IconSearch size={20} className="shrink-0 text-night/50" />
              <input
                id="hero-search"
                name="q"
                type="search"
                required
                maxLength={200}
                autoComplete="off"
                enterKeyHint="search"
                placeholder="Газар, хот эсвэл хаяг хайх"
                className="h-11 min-w-0 flex-1 bg-transparent text-base text-night placeholder:text-night/45 focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex h-11 shrink-0 items-center rounded-full bg-night px-5 text-[15px] font-semibold text-white transition-colors hover:bg-night/85"
              >
                Хайх
              </button>
            </div>
          </form>

          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
            <p className="flex gap-6 text-[15px] text-white/85">
              {HERO_FACTS.map(([n, label]) => (
                <span key={label} className="flex items-baseline gap-1.5">
                  <span className="text-[22px] font-semibold tabular-nums text-white">{n}</span>
                  {label}
                </span>
              ))}
            </p>
            <Link
              href="/map"
              className="inline-flex h-11 items-center gap-2 rounded-full border border-white/30 px-5 text-[15px] font-medium text-white transition-colors hover:border-white/60 hover:bg-white/5"
            >
              <IconMap size={18} />
              Газрын зураг
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
