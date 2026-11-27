import { isInMongolia, MONGOLIA_BBOX } from "../geo/mongolia";
import {
  RISK_CATEGORIES,
  RISK_LEVELS,
  RISK_ONGOING,
  RISK_SOURCES,
  type RiskCategory,
  type RiskLevel,
  type RiskOngoing,
  type RiskSource,
} from "./types";

// Монгол Улсын нутаг дэвсгэрийн хайрцаг (WGS84), хилийн шугамаас тооцоолсон.
export const MONGOLIA_BOUNDS = {
  latMin: MONGOLIA_BBOX.south,
  latMax: MONGOLIA_BBOX.north,
  lngMin: MONGOLIA_BBOX.west,
  lngMax: MONGOLIA_BBOX.east,
} as const;

/** Хилийн шугам хялбаршуулсан (~800 м) тул хилийн дагуух цэгийг энэ зайд зөвшөөрнө. */
const BORDER_TOLERANCE_KM = 1.5;

export const MAX_ATTACHMENTS = 5;
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
export const ALLOWED_ATTACHMENT_TYPES = ["image/jpeg", "image/png", "application/pdf"] as const;

/** Монгол Улсын нийт талбай ~156.4 сая га; үүнээс их утгыг буруу гэж үзнэ. */
const MAX_AREA_HA = 160_000_000;
const MAX_PEOPLE = 4_000_000;

/** Маягтын түүхий утгууд (бүгд текст: input-ийн утга). */
export type ReportDraft = {
  category: string;
  title: string;
  description: string;
  lat: string;
  lng: string;
  province: string;
  district: string;
  subdistrict: string;
  level: string;
  /** Тохиолдсон огноо "YYYY-MM-DD", заавал биш. */
  occurredAt: string;
  ongoing: string;
  /** "yes" эсвэл "". */
  lifeThreat: string;
  affectedPeople: string;
  affectedAreaHa: string;
  source: string;
  actionsTaken: string;
  organization: string;
  reporterName: string;
  reporterPhone: string;
};

export type ReportField = keyof ReportDraft;

export type ValidReport = {
  category: RiskCategory;
  title: string;
  description: string;
  lat: number;
  lng: number;
  province: string;
  district: string;
  subdistrict: string;
  level: RiskLevel;
  occurredAt: string | null;
  ongoing: RiskOngoing;
  lifeThreat: boolean;
  affectedPeople: number | null;
  affectedAreaHa: number | null;
  source: RiskSource;
  actionsTaken: string | null;
  organization: string;
  reporter: { name: string | null; phone: string | null };
};

export type ValidationResult =
  | { ok: true; value: ValidReport; errors: Partial<Record<ReportField, string>> }
  | { ok: false; errors: Partial<Record<ReportField, string>> };

export type AttachmentLike = { name: string; size: number; type: string };

export function validateAttachments(files: AttachmentLike[]): string | null {
  if (files.length > MAX_ATTACHMENTS) return `Хавсралт хамгийн ихдээ ${MAX_ATTACHMENTS} файл байна.`;
  for (const f of files) {
    if (!(ALLOWED_ATTACHMENT_TYPES as readonly string[]).includes(f.type)) {
      return `"${f.name}" файлын төрөл дэмжигдэхгүй. JPEG, PNG эсвэл PDF оруулна уу.`;
    }
    if (f.size > MAX_ATTACHMENT_BYTES) return `"${f.name}" файл 10 МБ-аас их байна.`;
  }
  return null;
}

/** Координатыг тоо болгож, хязгаарыг шалгана. */
export function parseCoordinate(raw: string, axis: "lat" | "lng"): number | null {
  const trimmed = raw.trim().replace(",", ".");
  if (!/^-?\d+(\.\d+)?$/.test(trimmed)) return null;
  const n = Number(trimmed);
  if (!Number.isFinite(n)) return null;
  if (axis === "lat" && (n < -90 || n > 90)) return null;
  if (axis === "lng" && (n < -180 || n > 180)) return null;
  return n;
}

/** "1 200", "1,200" гэх мэт бичлэгийг тоо болгоно. Хоосон бол null, буруу бол NaN. */
function parseOptionalNumber(raw: string, integer: boolean): number | null {
  const cleaned = raw.trim().replace(/[\s,]/g, "");
  if (!cleaned) return null;
  const pattern = integer ? /^\d+$/ : /^\d+(\.\d+)?$/;
  return pattern.test(cleaned) ? Number(cleaned) : NaN;
}

function isValidIsoDate(value: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (y < 1900 || y > 2100 || mo < 1 || mo > 12) return false;
  const daysInMonth = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  return d >= 1 && d <= daysInMonth;
}

/** Монгол утасны дугаар: 8 оронтой, +976 угтвартай байж болно. Цэвэрлэсэн дугаарыг буцаана. */
export function normalizePhone(raw: string): string | null {
  const digits = raw.replace(/[\s\-()]/g, "");
  const m = /^(?:\+?976)?(\d{8})$/.exec(digits);
  return m ? m[1] : null;
}

export function validateReport(draft: ReportDraft): ValidationResult {
  const errors: Partial<Record<ReportField, string>> = {};

  const category = (RISK_CATEGORIES as readonly string[]).includes(draft.category)
    ? (draft.category as RiskCategory)
    : null;
  if (!category) errors.category = "Эрсдлийн төрлөө сонгоно уу.";

  const title = draft.title.trim();
  if (title.length < 5) errors.title = "Гарчиг хамгийн багадаа 5 тэмдэгт байх ёстой.";
  else if (title.length > 120) errors.title = "Гарчиг 120 тэмдэгтээс хэтрэхгүй байна.";

  const description = draft.description.trim();
  if (description.length < 20) errors.description = "Тайлбар хамгийн багадаа 20 тэмдэгт байх ёстой.";
  else if (description.length > 2000) errors.description = "Тайлбар 2000 тэмдэгтээс хэтрэхгүй байна.";

  const lat = parseCoordinate(draft.lat, "lat");
  const lng = parseCoordinate(draft.lng, "lng");
  if (lat === null) errors.lat = "Өргөрөг -90-ээс 90-ийн хооронд тоо байх ёстой.";
  if (lng === null) errors.lng = "Уртраг -180-аас 180-ийн хооронд тоо байх ёстой.";
  if (lat !== null && lng !== null && !isInMongolia(lat, lng, BORDER_TOLERANCE_KM)) {
    errors.lat = errors.lat ?? "Байршил Монгол Улсын нутаг дэвсгэрт хамаарахгүй байна.";
  }

  const province = draft.province.trim();
  if (!province) errors.province = "Аймаг / нийслэлээ оруулна уу.";
  const district = draft.district.trim();
  if (!district) errors.district = "Сум / дүүргээ оруулна уу.";
  const subdistrict = draft.subdistrict.trim();
  if (!subdistrict) errors.subdistrict = "Баг / хороогоо оруулна уу.";

  const level = (RISK_LEVELS as readonly string[]).includes(draft.level) ? (draft.level as RiskLevel) : null;
  if (!level) errors.level = "Эрсдлийн түвшинг сонгоно уу.";

  // --- Нөлөөлөл ---
  const occurredRaw = draft.occurredAt.trim();
  if (occurredRaw && !isValidIsoDate(occurredRaw)) errors.occurredAt = "Огноо буруу байна.";
  const occurredAt = occurredRaw && !errors.occurredAt ? occurredRaw : null;

  const ongoing = (RISK_ONGOING as readonly string[]).includes(draft.ongoing) ? (draft.ongoing as RiskOngoing) : null;
  if (!ongoing) errors.ongoing = "Аюул үргэлжилж байгаа эсэхийг сонгоно уу.";

  const lifeThreat = draft.lifeThreat === "yes";

  const affectedPeople = parseOptionalNumber(draft.affectedPeople, true);
  if (affectedPeople !== null && (Number.isNaN(affectedPeople) || affectedPeople > MAX_PEOPLE)) {
    errors.affectedPeople = "Хүний тоог бүхэл тоогоор оруулна уу.";
  }
  const affectedAreaHa = parseOptionalNumber(draft.affectedAreaHa, false);
  if (affectedAreaHa !== null && (Number.isNaN(affectedAreaHa) || affectedAreaHa > MAX_AREA_HA)) {
    errors.affectedAreaHa = "Талбайг гектараар, тоогоор оруулна уу.";
  }

  const actionsTaken = draft.actionsTaken.trim();
  if (actionsTaken.length > 1000) errors.actionsTaken = "1000 тэмдэгтээс хэтрэхгүй байна.";

  // --- Эх сурвалж, холбоо барих ---
  const source = (RISK_SOURCES as readonly string[]).includes(draft.source) ? (draft.source as RiskSource) : null;
  if (!source) errors.source = "Мэдээллийн эх сурвалжаа сонгоно уу.";

  const organization = draft.organization.trim();
  if (!organization) errors.organization = "Хариуцах байгууллагаа оруулна уу.";

  const reporterName = draft.reporterName.trim();
  if (reporterName.length > 100) errors.reporterName = "Нэр 100 тэмдэгтээс хэтрэхгүй байна.";
  const phoneRaw = draft.reporterPhone.trim();
  const phone = phoneRaw ? normalizePhone(phoneRaw) : null;
  if (phoneRaw && !phone) errors.reporterPhone = "Утасны дугаар 8 оронтой байх ёстой (жишээ: 9911 2233).";

  if (Object.keys(errors).length > 0 || !category || !level || !ongoing || !source || lat === null || lng === null) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    errors,
    value: {
      category,
      title,
      description,
      lat,
      lng,
      province,
      district,
      subdistrict,
      level,
      occurredAt,
      ongoing,
      lifeThreat,
      affectedPeople,
      affectedAreaHa,
      source,
      actionsTaken: actionsTaken || null,
      organization,
      reporter: { name: reporterName || null, phone },
    },
  };
}
