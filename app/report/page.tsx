import { Suspense } from "react";
import ReportForm from "../../components/report/ReportForm";
import { Breadcrumbs, PageHeading, PageShell } from "../../components/ui/ui";

export const metadata = { title: "Эрсдэл мэдээлэх" };

export default function ReportPage() {
  return (
    <PageShell width="narrow">
      <div className="flex flex-col gap-4">
        <Breadcrumbs items={[{ label: "Нүүр хуудас", href: "/" }, { label: "Эрсдэл мэдээлэх" }]} />
        <PageHeading
          title="Эрсдэл мэдээлэх"
          description="Эрсдлийн төрөл, байршил, тайлбараа оруулаад шалгаад илгээнэ. Ноорог автоматаар хадгалагдана."
        />
      </div>
      <section className="rounded-2xl border border-line bg-surface p-4 sm:p-7">
        {/* ReportForm нь URL-аас (газрын зургаас ирсэн байршил) уншдаг тул Suspense дотор байна. */}
        <Suspense fallback={<FormSkeleton />}>
          <ReportForm />
        </Suspense>
      </section>
    </PageShell>
  );
}

function FormSkeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-6" aria-busy="true" aria-label="Маягт ачаалж байна">
      <div className="grid grid-cols-4 gap-2">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="h-1.5 rounded-full bg-line" />
        ))}
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <span key={i} className="h-14 rounded-xl bg-sunken ring-1 ring-line" />
        ))}
      </div>
      <span className="h-12 rounded-xl bg-sunken ring-1 ring-line" />
      <span className="h-32 rounded-xl bg-sunken ring-1 ring-line" />
    </div>
  );
}
