import type { Metadata } from "next";
import { Suspense } from "react";
import MapLoader from "../../components/map/MapLoader";
import { getRiskRecords } from "../../lib/risk/records";
import type { RiskRecord } from "../../lib/risk/types";

export const metadata: Metadata = {
  title: "Эрсдэлийн зураг",
  description:
    "Монгол Улсын газрын зураг: эрсдлийн бүртгэл, хаяг ба what3words хайлт, дурын цэгийн өндөршил, цаг агаар.",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

function coordinate(v: string | undefined, min: number, max: number): number | null {
  if (!v || !/^-?\d{1,3}(\.\d+)?$/.test(v)) return null;
  const n = Number(v);
  return n >= min && n <= max ? n : null;
}

export default function MapPage(props: PageProps<"/map">) {
  const records = getRiskRecords();
  return (
    <main className="osm-page">
      <h1 className="sr-only">Эрсдэлийн зураг</h1>
      <Suspense fallback={<div className="osm-loading">Газрын зураг ачаалж байна…</div>}>
        <MapContent searchParams={props.searchParams as SearchParams} records={records} />
      </Suspense>
    </main>
  );
}

async function MapContent({ searchParams, records }: { searchParams: SearchParams; records: RiskRecord[] }) {
  const params = await searchParams;
  const risk = first(params.risk);
  const initialRiskId = risk && risk.length > 0 ? risk : null;
  const lat = coordinate(first(params.lat), -90, 90);
  const lng = coordinate(first(params.lng), -180, 180);
  const initialPoint = lat !== null && lng !== null ? { lat, lng } : null;
  const initialQuery = (first(params.q) ?? "").trim().slice(0, 200);
  // key: URL өөрчлөгдөж шинээр орж ирэхэд газрын зургийг дахин үүсгэж анхны байрлалыг тохируулна.
  const key = `${initialRiskId ?? ""}|${lat ?? ""},${lng ?? ""}|${initialQuery}`;
  return (
    <MapLoader
      key={key}
      records={records}
      initialRiskId={initialRiskId}
      initialPoint={initialPoint}
      initialQuery={initialQuery}
    />
  );
}
