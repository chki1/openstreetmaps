import type { PointSelection } from "./PlaceCard";

/** Газрын зураг дээр сонгогдсон цэг. Мэдээллийн самбар үүн дээр тулгуурлана. */
export type MapSelection = { kind: "point" } & PointSelection;

/** Давхарга: аймгийн төвүүдийн pin, нийслэлийн дүүргүүдийн нутаг. */
export type AdminLayerState = { centers: boolean; districts: boolean };
