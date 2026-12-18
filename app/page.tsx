import Image from "next/image";
import Link from "next/link";
import { IconMap, IconSearch } from "../components/ui/icons";
import { UB_DISTRICTS } from "../lib/geo/ub-districts";
import earthAtNight from "../public/hero/earth-asia-night.webp";

export const metadata = { title: "Нүүр хуудас" };

const HERO_FACTS = [
  ["21", "аймаг"],
  ["1", "нийслэл"],
  ["9", "дүүрэг"],
] as const;

/**
 * Дээд хэсгийн дэвсгэр: Азийн шөнийн гэрэл (NASA Earth Observatory, Black Marble 2016, Suomi NPP VIIRS; АНУ-д
 * зохиогчийн эрхгүй). Монгол зургийн ~55% / 33%-д байгаа тул утсан дээр ч харагдахаар object-position-оор барина.
 */
const HERO_BLUR =
  "data:image/webp;base64,UklGRj4AAABXRUJQVlA4IDIAAACwAQCdASoQAAcAA4BaJZwAAsf1h9kAAP731uYN0nW/3AftC5dpOHbz5Cat+PmTBT3oAA==";

/** Дүүргийн нэрийн цэгт ийм томруулалтаар газрын зургийг нээнэ (дүүрэг бүтнээрээ харагдана). */
const DISTRICT_ZOOM = 11;

function mapHref(lat: number, lng: number, zoom: number): string {
  const params = new URLSearchParams({ lat: lat.toFixed(6), lng: lng.toFixed(6), z: String(zoom) });
  return `/map?${params.toString()}`;
}

export default function HomePage() {
  return (
    <main className="flex flex-col">
      <Hero />
      <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        <Districts />
      </div>
    </main>
  );
}

function Districts() {
  return (
    <section aria-labelledby="districts-heading" className="flex max-w-3xl flex-col gap-4">
      <div>
        <h2 id="districts-heading" className="text-[22px] font-semibold tracking-tight text-ink">
          Нийслэлийн дүүргүүд
        </h2>
        <p className="mt-1 text-[15px] text-muted">Дүүргийн нэр дээр дарж газрын зураг дээрээс харна.</p>
      </div>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {UB_DISTRICTS.map((d) => (
          <li key={d.id}>
            <Link
              href={mapHref(d.label.lat, d.label.lng, DISTRICT_ZOOM)}
              className="flex h-11 items-center rounded-xl bg-sunken px-3 text-[15px] text-ink ring-1 ring-line transition-colors hover:bg-line/50"
            >
              {d.name}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Hero() {
  return (
    <section className="relative isolate overflow-hidden border-b border-line bg-night text-white">
      <div className="absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <Image
          src={earthAtNight}
          alt=""
          fill
          preload
          sizes="100vw"
          placeholder="blur"
          blurDataURL={HERO_BLUR}
          className="hero-drift object-cover object-[55%_33%]"
        />
        {/* Текст зүүн талд тул зүүн тал илүү бараан: цагаан бичиг 4.5:1-ээс дээш тодосголтой үлдэнэ. */}
        <div className="absolute inset-0 bg-linear-to-r from-black/85 via-black/70 to-black/45 lg:via-black/55 lg:to-black/0" />
        <div className="absolute inset-0 bg-linear-to-t from-black/45 to-transparent" />
        <div className="graticule absolute inset-0 opacity-60" />
      </div>
      <div className="mx-auto max-w-6xl px-4 pt-12 pb-14 sm:px-6 sm:pt-16 sm:pb-16">
        <div className="max-w-2xl">
          <h1 className="font-display text-[clamp(2rem,5vw,3.1rem)] leading-[1.1] font-medium tracking-[-0.015em] text-balance">
            OpenStreetMap Sample
          </h1>
          <p className="mt-5 max-w-[52ch] text-[17px] leading-relaxed text-white/75">
            Газрын зураг дээр дурын цэгт дарж хаяг, далайн түвшнээс дээш өндөр, одоогийн цаг агаарыг нь харна. Газар,
            хаяг эсвэл what3words хаягаар хайж болно.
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
