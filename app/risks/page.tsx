import Link from "next/link";
import { Suspense } from "react";
import { RiskPagination, RiskTable } from "../../components/risk/RiskTable";
import { IconPlus, IconSearch } from "../../components/ui/icons";
import { Breadcrumbs, EmptyState, PageHeading, PageShell, buttonClass, inputClass } from "../../components/ui/ui";
import { CATEGORY_LABELS, LEVEL_LABELS, ONGOING_LABELS, STATUS_LABELS } from "../../lib/risk/labels";
import { formatCount } from "../../lib/risk/format";
import { getRiskRecords } from "../../lib/risk/records";
import {
  PAGE_SIZE,
  SORT_LABELS,
  filterRecords,
  paginate,
  parseFilters,
  sortRecords,
  type RiskSort,
} from "../../lib/risk/query";
import { RISK_CATEGORIES, RISK_LEVELS, RISK_ONGOING, RISK_STATUSES } from "../../lib/risk/types";

export const metadata = { title: "Эрсдэлийн бүртгэл" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function RisksPage(props: PageProps<"/risks">) {
  // searchParams нь request-time өгөгдөл тул Suspense-д оруулна (cacheComponents).
  return (
    <PageShell>
      <Suspense fallback={<p className="text-sm text-muted">Ачаалж байна…</p>}>
        <RegistryContent searchParams={props.searchParams as SearchParams} />
      </Suspense>
    </PageShell>
  );
}

async function RegistryContent({ searchParams }: { searchParams: SearchParams }) {
  const { filters, sort, page: requestedPage } = parseFilters(await searchParams);
  const all = getRiskRecords();
  const filtered = sortRecords(filterRecords(all, filters), sort);
  const page = paginate(filtered, requestedPage, PAGE_SIZE);
  const provinces = [...new Set(all.map((r) => r.province))].sort((a, b) => a.localeCompare(b, "mn"));
  const hasFilters =
    filters.q !== "" ||
    filters.category !== null ||
    filters.level !== null ||
    filters.status !== null ||
    filters.province !== null ||
    filters.ongoing !== null ||
    filters.lifeThreat;

  return (
    <>
      <div className="flex flex-col gap-4">
        <Breadcrumbs items={[{ label: "Нүүр хуудас", href: "/" }, { label: "Эрсдэлийн бүртгэл" }]} />
        <PageHeading
          title="Эрсдэлийн бүртгэл"
          description={`Нийт ${formatCount(all.length)} бүртгэлээс ${formatCount(filtered.length)} нь шүүлтэд таарч байна.`}
          action={
            <Link href="/report" className={buttonClass("primary")}>
              <IconPlus size={18} />
              Эрсдэл мэдээлэх
            </Link>
          }
        />
      </div>

      {/* GET форм: шүүлт бүр URL-д хадгалагдана, JavaScript шаардлагагүй. */}
      <form
        method="get"
        action="/risks"
        role="search"
        aria-label="Бүртгэл шүүх"
        className="grid grid-cols-2 gap-3 rounded-2xl border border-line bg-surface p-4 sm:p-5 lg:grid-cols-6"
      >
        <label className="flex flex-col gap-1.5 text-[13px] font-medium text-muted col-span-2 lg:col-span-6">
          Хайх
          <span className="relative">
            <IconSearch size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
            <input
              type="search"
              name="q"
              defaultValue={filters.q}
              placeholder="Дугаар, гарчиг, тайлбар…"
              maxLength={200}
              className={`${inputClass} pl-10`}
            />
          </span>
        </label>
        <SelectField name="category" label="Төрөл" value={filters.category} options={RISK_CATEGORIES.map((c) => [c, CATEGORY_LABELS[c]])} />
        <SelectField name="level" label="Түвшин" value={filters.level} options={RISK_LEVELS.map((l) => [l, LEVEL_LABELS[l]])} />
        <SelectField name="status" label="Статус" value={filters.status} options={RISK_STATUSES.map((s) => [s, STATUS_LABELS[s]])} />
        <SelectField name="province" label="Аймаг / нийслэл" value={filters.province} options={provinces.map((p) => [p, p])} />
        <SelectField name="ongoing" label="Явц" value={filters.ongoing} options={RISK_ONGOING.map((o) => [o, ONGOING_LABELS[o]])} />
        <SelectField
          name="sort"
          label="Эрэмбэ"
          value={sort}
          allowAll={false}
          options={(Object.keys(SORT_LABELS) as RiskSort[]).map((s) => [s, SORT_LABELS[s]])}
          wide
        />
        <div className="col-span-2 flex flex-wrap items-center gap-x-4 gap-y-3 pt-1 lg:col-span-6">
          <label className="mr-auto inline-flex cursor-pointer items-center gap-2.5 text-[14px] text-ink">
            <input
              type="checkbox"
              name="lifeThreat"
              value="1"
              defaultChecked={filters.lifeThreat}
              className="h-[18px] w-[18px] accent-danger"
            />
            Зөвхөн хүний амь насанд аюултай
          </label>
          <button type="submit" className={buttonClass("primary", "sm")}>
            Шүүх
          </button>
          {hasFilters && (
            <Link href="/risks" className={buttonClass("ghost", "sm")}>
              Шүүлтийг цэвэрлэх
            </Link>
          )}
        </div>
      </form>

      {all.length === 0 ? (
        <EmptyState
          title="Эрсдэлийн бүртгэл хоосон байна"
          action={
            <Link href="/report" className={buttonClass("secondary", "sm")}>
              Эрсдэл мэдээлэх
            </Link>
          }
        >
          Өгөгдлийн сан холбогдсоны дараа бүртгэлүүд энд харагдана.
        </EmptyState>
      ) : page.total === 0 ? (
        <EmptyState title="Шүүлтэд таарах бүртгэл олдсонгүй">Шүүлтийн нөхцлөө өөрчилнө үү.</EmptyState>
      ) : (
        <>
          <RiskTable page={page} />
          <RiskPagination page={page} filters={filters} sort={sort} />
        </>
      )}
    </>
  );
}

function SelectField({
  name,
  label,
  value,
  options,
  allowAll = true,
  wide = false,
}: {
  name: string;
  label: string;
  value: string | null;
  options: readonly (readonly [string, string])[];
  allowAll?: boolean;
  wide?: boolean;
}) {
  return (
    <label className={`flex min-w-0 flex-col gap-1.5 text-[13px] font-medium text-muted ${wide ? "col-span-2 lg:col-span-1" : ""}`}>
      {label}
      <select name={name} defaultValue={value ?? ""} className={`${inputClass} cursor-pointer`}>
        {allowAll && <option value="">Бүгд</option>}
        {options.map(([v, text]) => (
          <option key={v} value={v}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}
