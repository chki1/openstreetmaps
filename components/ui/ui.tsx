import Link from "next/link";
import type { ReactNode } from "react";

// --- Товчны загвар (Link болон button хоёуланд ашиглана) ---

type ButtonVariant = "primary" | "secondary" | "ghost";
type ButtonSize = "md" | "sm";

const BUTTON_BASE =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45";

const BUTTON_SIZES: Record<ButtonSize, string> = {
  md: "h-11 px-5 text-[15px]",
  sm: "h-9 px-4 text-sm",
};

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-accent text-accent-ink hover:bg-accent-hover",
  secondary: "border border-line-strong bg-surface text-ink hover:border-ink/40 hover:bg-sunken",
  ghost: "text-muted hover:bg-sunken hover:text-ink",
};

export function buttonClass(variant: ButtonVariant = "primary", size: ButtonSize = "md"): string {
  return `${BUTTON_BASE} ${BUTTON_SIZES[size]} ${BUTTON_VARIANTS[variant]}`;
}

/** Текст оруулах талбарын нийтлэг загвар. iOS дээр томруулахгүйн тулд 16px. */
export const inputClass =
  "w-full min-w-0 rounded-[10px] border border-line-strong bg-surface px-3.5 py-2.5 text-base text-ink placeholder:text-muted/70 transition-colors hover:border-ink/40 focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-accent/40 aria-[invalid=true]:border-danger";

export function Breadcrumbs({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Замын харагдац" className="text-sm text-muted">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {items.map((item, i) => (
          <li key={`${item.label}-${i}`} className="flex min-w-0 items-center gap-2">
            {i > 0 && (
              <span aria-hidden="true" className="text-line-strong">
                /
              </span>
            )}
            {item.href && i < items.length - 1 ? (
              <Link href={item.href} className="rounded hover:text-ink hover:underline">
                {item.label}
              </Link>
            ) : (
              <span aria-current={i === items.length - 1 ? "page" : undefined} className="truncate text-ink">
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-start gap-2 rounded-2xl border border-dashed border-line-strong bg-surface/60 px-6 py-8 sm:px-8 sm:py-10">
      <p className="text-lg font-semibold text-ink">{title}</p>
      {children && <div className="max-w-[60ch] text-[15px] leading-relaxed text-muted">{children}</div>}
      {action && <div className="mt-3 flex flex-wrap gap-3">{action}</div>}
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-line bg-surface p-5 sm:p-6 ${className}`}>{children}</section>;
}

export function SectionTitle({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <h2 id={id} className="text-[17px] font-semibold tracking-tight text-ink">
      {children}
    </h2>
  );
}

export function PageHeading({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="flex min-w-0 flex-col gap-2">
        <h1 className="font-display text-[1.75rem] leading-[1.15] font-medium tracking-[-0.01em] text-balance text-ink sm:text-[2.25rem]">
          {title}
        </h1>
        {description && <p className="max-w-[62ch] text-[15px] leading-relaxed text-muted sm:text-base">{description}</p>}
      </div>
      {action}
    </div>
  );
}

/** Хуудасны агуулгын нийтлэг өргөн, зай. */
export function PageShell({ children, width = "wide" }: { children: ReactNode; width?: "wide" | "medium" | "narrow" }) {
  const max = width === "wide" ? "max-w-6xl" : width === "medium" ? "max-w-4xl" : "max-w-3xl";
  return (
    <main className={`mx-auto flex w-full ${max} flex-col gap-6 px-4 pt-6 pb-16 sm:gap-8 sm:px-6 sm:pt-10`}>{children}</main>
  );
}
