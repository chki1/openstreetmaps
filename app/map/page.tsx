import type { Metadata } from "next";
import { Suspense } from "react";
import MapLoader from "../../components/map/MapLoader";

export const metadata: Metadata = {
  title: "Газрын зураг",
  description:
    "Монгол Улсын газрын зураг: аймгийн төвүүд, нийслэлийн дүүргүүд, хаяг ба what3words хайлт, дурын цэгийн өндөршил, цаг агаар.",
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

function zoomLevel(v: string | undefined): number | null {
  if (!v || !/^\d{1,2}$/.test(v)) return null;
  const n = Number(v);
  return n >= 3 && n <= 19 ? n : null;
}

export default function MapPage(props: PageProps<"/map">) {
  return (
    <main className="osm-page">
      <h1 className="sr-only">Газрын зураг</h1>
      <Suspense fallback={<div className="osm-loading">Газрын зураг ачаалж байна…</div>}>
        <MapContent searchParams={props.searchParams as SearchParams} />
      </Suspense>
    </main>
  );
}

async function MapContent({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const lat = coordinate(first(params.lat), -90, 90);
  const lng = coordinate(first(params.lng), -180, 180);
  const initialPoint = lat !== null && lng !== null ? { lat, lng } : null;
  const initialZoom = initialPoint ? zoomLevel(first(params.z)) : null;
  const initialQuery = (first(params.q) ?? "").trim().slice(0, 200);
  // key: URL өөрчлөгдөж шинээр орж ирэхэд газрын зургийг дахин үүсгэж анхны байрлалыг тохируулна.
  const key = `${lat ?? ""},${lng ?? ""},${initialZoom ?? ""}|${initialQuery}`;
  return <MapLoader key={key} initialPoint={initialPoint} initialZoom={initialZoom} initialQuery={initialQuery} />;
}
