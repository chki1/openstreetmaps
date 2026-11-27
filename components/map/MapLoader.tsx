"use client";

import dynamic from "next/dynamic";
import "leaflet/dist/leaflet.css";
import "./leaflet-theme.css";
import "./osm-map.css";
import type { LatLng } from "../../lib/geo/mongolia";

// Leaflet нь `window`-г шууд ашигладаг тул сервер дээр render хийхгүй (ssr: false).
// App Router дээр ssr: false-г зөвхөн Client Component дотор бичих боломжтой.
const OsmMap = dynamic(() => import("./OsmMap"), {
  ssr: false,
  loading: () => <div className="osm-loading">Газрын зураг ачаалж байна…</div>,
});

type Props = {
  initialPoint: LatLng | null;
  initialZoom: number | null;
  initialQuery: string;
};

export default function MapLoader(props: Props) {
  return <OsmMap {...props} />;
}
