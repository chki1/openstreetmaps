import type { RiskCategory, RiskRecord } from "../../lib/risk/types";
import type { PointSelection } from "./PlaceCard";

/** Газрын зураг дээр сонгогдсон зүйл. Мэдээллийн самбар үүн дээр тулгуурлана. */
export type MapSelection = { kind: "risk"; record: RiskRecord } | ({ kind: "point" } & PointSelection);

/** Эрсдлийн төрөл бүрийн давхарга асаалттай эсэх. */
export type LayerState = Record<RiskCategory, boolean>;

/** Засаг захиргааны давхарга: аймгийн төвүүдийн pin, нийслэлийн дүүргүүдийн нутаг. */
export type AdminLayerState = { centers: boolean; districts: boolean };
