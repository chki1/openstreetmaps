import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { CategoryGlyph } from "../../../components/risk/CategoryGlyph";
import { LevelBadge, StatusBadge } from "../../../components/risk/badges";
import { IconMap } from "../../../components/ui/icons";
import { Breadcrumbs, Card, PageHeading, PageShell, SectionTitle, buttonClass } from "../../../components/ui/ui";
import {
  ATTACHMENT_KIND_LABELS,
  CATEGORY_LABELS,
  EMERGENCY_NUMBERS,
  LEVEL_COLORS,
  ONGOING_LABELS,
  SOURCE_LABELS,
} from "../../../lib/risk/labels";
import { formatCoordinate, formatCount, formatDate } from "../../../lib/risk/format";
import { getRiskRecords } from "../../../lib/risk/records";

// Бүртгэлийн дугаар нь урьдчилан мэдэгдэхгүй (generateStaticParams-гүй) тул request бүрт render хийнэ.
// connection() нь prerender-ийг зогсооно → notFound() үнэн 404 статус буцаана (200 биш).
export const instant = false;

export default async function RiskDetailPage(props: PageProps<"/risks/[id]">) {
  await connection();
  const { id: rawId } = await props.params;
  // Энэ Next.js хувилбарт params нь URL-encoded хэлбэрээр ирдэг тул тайлна.
  const id = safeDecode(rawId);
  const record = getRiskRecords().find((r) => r.id === id);
  if (!record) notFound();

  return (
    <PageShell width="medium">
      <div className="flex flex-col gap-4">
        <Breadcrumbs
          items={[
            { label: "Нүүр хуудас", href: "/" },
            { label: "Эрсдэлийн бүртгэл", href: "/risks" },
            { label: record.id },
          ]}
        />
        <PageHeading title={record.title} />
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <span className="inline-flex items-center gap-2 text-sm text-ink">
            <CategoryGlyph category={record.category} size={16} color={LEVEL_COLORS[record.level]} />
            {CATEGORY_LABELS[record.category]}
          </span>
          <LevelBadge level={record.level} />
          <StatusBadge status={record.status} />
          <Link href={`/map?risk=${encodeURIComponent(record.id)}`} className={`${buttonClass("secondary", "sm")} sm:ml-auto`}>
            <IconMap size={16} />
            Газрын зураг дээр харах
          </Link>
        </div>
      </div>

      {record.lifeThreat && (
        <div role="note" className="rounded-2xl border border-danger/40 bg-danger-soft p-4 sm:p-5">
          <p className="text-[15px] font-semibold text-danger">Хүний амь нас, эрүүл мэндэд шууд аюултай гэж мэдээлэгдсэн.</p>
          <p className="mt-1 text-sm text-ink/80">
            Яаралтай тусламж:{" "}
            {EMERGENCY_NUMBERS.map((e, i) => (
              <span key={e.number}>
                {i > 0 && ", "}
                <a href={`tel:${e.number}`} className="font-semibold tabular-nums underline-offset-2 hover:underline">
                  {e.number}
                </a>{" "}
                {e.label.toLowerCase()}
              </span>
            ))}
          </p>
        </div>
      )}

      <section aria-label="Нөлөөлөл" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Явц" value={ONGOING_LABELS[record.ongoing]} />
        <Stat label="Тохиолдсон" value={record.occurredAt ? formatDate(record.occurredAt) : "Тодорхойгүй"} />
        <Stat label="Өртсөн хүн" value={record.affectedPeople !== null ? formatCount(record.affectedPeople) : "—"} />
        <Stat label="Өртсөн талбай" value={record.affectedAreaHa !== null ? `${formatCount(record.affectedAreaHa)} га` : "—"} />
      </section>

      <Card>
        <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
          <Field label="Дугаар" value={record.id} />
          <Field label="Бүртгэсэн огноо" value={formatDate(record.reportedAt)} />
          <Field label="Аймаг / нийслэл" value={record.province} />
          <Field label="Сум / дүүрэг" value={record.district} />
          <Field label="Баг / хороо" value={record.subdistrict} />
          <Field label="Хариуцах байгууллага" value={record.organization} />
          <Field label="Хуваарилагдсан ажилтан" value={record.assignee ?? "Хуваарилаагүй"} />
          <Field label="Координат" value={`${formatCoordinate(record.lat)}, ${formatCoordinate(record.lng)}`} />
          <Field label="Мэдээллийн эх сурвалж" value={SOURCE_LABELS[record.source]} />
        </dl>
      </Card>

      <Card>
        <div className="mb-3">
          <SectionTitle>Тайлбар</SectionTitle>
        </div>
        <p className="max-w-[68ch] whitespace-pre-line text-[15px] leading-7 text-ink/90">{record.description}</p>
      </Card>

      {record.actionsTaken && (
        <Card>
          <div className="mb-3">
            <SectionTitle>Авсан арга хэмжээ</SectionTitle>
          </div>
          <p className="max-w-[68ch] whitespace-pre-line text-[15px] leading-7 text-ink/90">{record.actionsTaken}</p>
        </Card>
      )}

      <Card>
        <div className="mb-3">
          <SectionTitle>Хавсралт</SectionTitle>
        </div>
        {record.attachments.length === 0 ? (
          <p className="text-sm text-muted">Хавсралт байхгүй.</p>
        ) : (
          <ul className="divide-y divide-line">
            {record.attachments.map((a) => (
              <li key={a.url} className="flex items-center justify-between gap-3 py-3 text-sm">
                <span className="min-w-0 truncate text-ink">{a.name}</span>
                <span className="shrink-0 rounded-full bg-sunken px-2.5 py-0.5 text-xs text-muted">
                  {ATTACHMENT_KIND_LABELS[a.kind]}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </PageShell>
  );
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-line bg-surface px-4 py-3.5">
      <p className="text-[13px] text-muted">{label}</p>
      <p className="mt-1 text-[17px] font-semibold tabular-nums text-ink">{value}</p>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className="break-words text-[15px] tabular-nums text-ink">{value}</dd>
    </div>
  );
}
