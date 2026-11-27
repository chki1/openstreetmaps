import type { RiskCategory, RiskLevel, RiskOngoing, RiskSource, RiskStatus } from "./types";

// Монгол хэл дээрх нэршил. Бүх UI энд нэг удаа тодорхойлогдоно.

export const CATEGORY_LABELS: Record<RiskCategory, string> = {
  flood: "Үерийн эрсдэл",
  earthquake: "Газар хөдлөлтийн эрсдэл",
  soil: "Хөрсний тогтворгүй байдал",
  pollution: "Байгаль орчны бохирдол",
  fire: "Түймрийн эрсдэл",
  traffic: "Замын осол",
  health: "Эрүүл мэндийн орчны эрсдэл",
  drought: "Ган",
  dzud: "Зуд",
  storm: "Цасан болон шороон шуурга",
  livestock: "Мал, амьтны халдварт өвчин",
  infrastructure: "Дэд бүтцийн эвдрэл",
  other: "Бусад",
};

/** Төрөл бүрийн богино тайлбар: маягтад сонголт хийхэд туслана. */
export const CATEGORY_HINTS: Record<RiskCategory, string> = {
  flood: "Гол мөрний халилт, аадар борооны үер",
  earthquake: "Газар хөдлөлт, түүний дараах эвдрэл",
  soil: "Хөрсний гулсалт, нуралт, суулт",
  pollution: "Ус, хөрс, агаарын бохирдол",
  fire: "Хээрийн болон ойн түймэр, барилгын гал",
  traffic: "Замын хөдөлгөөний осол, аюултай хэсэг",
  health: "Халдварт өвчин, ундны усны аюул",
  drought: "Удаан хугацааны хуурайшилт, бэлчээрийн доройтол",
  dzud: "Хүйтэн, цасан бүрхүүлээс малд учрах хохирол",
  storm: "Цасан шуурга, шороон шуурга, хүчтэй салхи",
  livestock: "Шүлхий, бруцеллёз зэрэг малын өвчин",
  infrastructure: "Гүүр, зам, цахилгаан, дулааны шугамын эвдрэл",
  other: "Дээрх төрлүүдэд хамаарахгүй эрсдэл. Гарчиг, тайлбарт дэлгэрэнгүй бичнэ үү.",
};

export const LEVEL_LABELS: Record<RiskLevel, string> = {
  low: "Бага",
  medium: "Дунд",
  high: "Өндөр",
};

// Түвшний өнгө: ногоон / шар / улаан. Газрын зураг, хүснэгт, карт дээр ижил байна.
export const LEVEL_COLORS: Record<RiskLevel, string> = {
  low: "#16a34a",
  medium: "#eab308",
  high: "#dc2626",
};

export const STATUS_LABELS: Record<RiskStatus, string> = {
  registered: "Бүртгэсэн",
  assigned: "Хуваарилсан",
  investigating: "Судалж байгаа",
  resolved: "Шийдвэрлэсэн",
};

export const ONGOING_LABELS: Record<RiskOngoing, string> = {
  yes: "Үргэлжилж байгаа",
  no: "Зогссон",
  unknown: "Тодорхойгүй",
};

export const SOURCE_LABELS: Record<RiskSource, string> = {
  witness: "Өөрөө харсан",
  reported: "Бусдаас сонссон",
  media: "Хэвлэл мэдээлэл, сошиал сүлжээ",
  measurement: "Хэмжилт, судалгаа",
};

export const ATTACHMENT_KIND_LABELS = {
  image: "Зураг",
  document: "Баримт",
} as const;

/** Монгол Улсын яаралтай тусламжийн дугаарууд (Харилцаа холбооны зохицуулах хороо). */
export const EMERGENCY_NUMBERS = [
  { number: "105", label: "Онцгой байдал" },
  { number: "101", label: "Гал түймэр" },
  { number: "102", label: "Цагдаа" },
  { number: "103", label: "Түргэн тусламж" },
] as const;
