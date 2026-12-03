import type { PointSelection } from "./PlaceCard";

/** Газрын зураг дээр сонгогдсон цэг. Мэдээллийн самбар үүн дээр тулгуурлана. */
export type MapSelection = { kind: "point" } & PointSelection;

/** Давхарга: нийслэлийн дүүргүүдийн нутаг, жишээ (зохиомол) цэгүүд. */
export type AdminLayerState = { districts: boolean; points: boolean };
