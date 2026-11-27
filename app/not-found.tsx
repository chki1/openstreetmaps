import Link from "next/link";
import { CategoryGlyph } from "../components/risk/CategoryGlyph";
import { buttonClass } from "../components/ui/ui";

export const metadata = { title: "Хуудас олдсонгүй" };

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-start justify-center gap-5 px-4 py-20 sm:px-6">
      <div className="flex items-center gap-2 text-muted" aria-hidden="true">
        <CategoryGlyph category="soil" size={20} />
        <span className="text-xl font-semibold tabular-nums">404</span>
      </div>
      <h1 className="font-display text-[2rem] leading-tight font-medium tracking-[-0.01em] text-ink">
        Хуудас олдсонгүй
      </h1>
      <p className="text-[15px] leading-relaxed text-muted">
        Таны хайсан хуудас эсвэл бүртгэл байхгүй эсвэл шилжсэн байна.
      </p>
      <div className="mt-2 flex flex-wrap gap-3">
        <Link href="/" className={buttonClass("primary")}>
          Нүүр хуудас руу
        </Link>
        <Link href="/risks" className={buttonClass("secondary")}>
          Эрсдэлийн бүртгэл
        </Link>
      </div>
    </main>
  );
}
