// Эрсдэлийн бүртгэлийн өгөгдлийн загвар.
// Энэ файл зөвхөн төрөл (type) тодорхойлно. Өгөгдөл нь `records.ts`-ээс ирнэ.

export const RISK_CATEGORIES = [
  "flood",
  "earthquake",
  "soil",
  "pollution",
  "fire",
  "traffic",
  "health",
  // Монгол оронд онцгой ач холбогдолтой гамшгууд:
  "drought",
  "dzud",
  "storm",
  "livestock",
  "infrastructure",
  // Дээрх төрлүүдэд хамаарахгүй бусад эрсдэл. Жагсаалтын хамгийн сүүлд байна.
  "other",
] as const;
export type RiskCategory = (typeof RISK_CATEGORIES)[number];

export const RISK_LEVELS = ["low", "medium", "high"] as const;
export type RiskLevel = (typeof RISK_LEVELS)[number];

// Бүртгэсэн → Хуваарилсан → Судалж байгаа → Шийдвэрлэсэн
export const RISK_STATUSES = ["registered", "assigned", "investigating", "resolved"] as const;
export type RiskStatus = (typeof RISK_STATUSES)[number];

/** Аюул одоо үргэлжилж байгаа эсэх. */
export const RISK_ONGOING = ["yes", "no", "unknown"] as const;
export type RiskOngoing = (typeof RISK_ONGOING)[number];

/** Мэдээллийн эх сурвалж: мэдээлэгч хэрхэн мэдсэн бэ. */
export const RISK_SOURCES = ["witness", "reported", "media", "measurement"] as const;
export type RiskSource = (typeof RISK_SOURCES)[number];

export type RiskAttachment = {
  name: string;
  url: string;
  kind: "image" | "document";
};

export type RiskRecord = {
  /** Давтагдашгүй бүртгэлийн дугаар, жишээ нь "ЭР-2026-000001". */
  id: string;
  title: string;
  category: RiskCategory;
  description: string;
  /** WGS84 координат, аравтын градус. */
  lat: number;
  lng: number;
  /** Захиргааны нэгж: аймаг/нийслэл → сум/дүүрэг → баг/хороо. */
  province: string;
  district: string;
  subdistrict: string;
  level: RiskLevel;
  /** Бүртгэсэн огноо, ISO формат "YYYY-MM-DD". */
  reportedAt: string;
  /** Аюул тохиолдсон (эхэлсэн) огноо, мэдэгдэхгүй бол null. */
  occurredAt: string | null;
  /** Аюул үргэлжилж байгаа эсэх. */
  ongoing: RiskOngoing;
  /** Хүний амь нас, эрүүл мэндэд шууд аюул учруулж байгаа эсэх. */
  lifeThreat: boolean;
  /** Өртсөн (өртөж болзошгүй) хүний тоо, мэдэгдэхгүй бол null. */
  affectedPeople: number | null;
  /** Өртсөн талбай, гектараар; мэдэгдэхгүй бол null. */
  affectedAreaHa: number | null;
  source: RiskSource;
  /** Одоогоор авсан арга хэмжээ. */
  actionsTaken: string | null;
  status: RiskStatus;
  /** Хариуцсан байгууллага. */
  organization: string;
  /** Хуваарилагдсан ажилтан, байхгүй бол null. */
  assignee: string | null;
  attachments: RiskAttachment[];
};
