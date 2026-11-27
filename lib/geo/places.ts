// Аймгийн төвүүд ба нийслэл. /map хуудсанд pin-ээр тэмдэглэгдэх (components/map/adminLayers.ts)
// ба хайлтын санал болгох жагсаалтад (интернэтгүй ч шууд) ашиглагдана.

export type AimagCenter = {
  id: string;
  /** Төвийн нэр (хот). */
  name: string;
  /** Аймаг эсвэл нийслэл. */
  province: string;
  /** Латин үсгээр хайхад (жишээ: "darkhan"). */
  latin: string;
  lat: number;
  lng: number;
};

export const AIMAG_CENTERS: readonly AimagCenter[] = [
  { id: "ulaanbaatar", name: "Улаанбаатар", province: "Нийслэл", latin: "ulaanbaatar ulan bator", lat: 47.9184, lng: 106.9177 },
  { id: "arkhangai", name: "Цэцэрлэг", province: "Архангай аймаг", latin: "tsetserleg arkhangai", lat: 47.4769, lng: 101.4542 },
  { id: "bayan-ulgii", name: "Өлгий", province: "Баян-Өлгий аймаг", latin: "ulgii olgii bayan-ulgii bayan-olgii", lat: 48.9683, lng: 89.9625 },
  { id: "bayankhongor", name: "Баянхонгор", province: "Баянхонгор аймаг", latin: "bayankhongor", lat: 46.1944, lng: 100.7181 },
  { id: "bulgan", name: "Булган", province: "Булган аймаг", latin: "bulgan", lat: 48.8125, lng: 103.5347 },
  { id: "govi-altai", name: "Алтай", province: "Говь-Алтай аймаг", latin: "altai govi-altai gobi-altai", lat: 46.3722, lng: 96.2583 },
  { id: "govisumber", name: "Чойр", province: "Говьсүмбэр аймаг", latin: "choir govisumber", lat: 46.3611, lng: 108.3611 },
  { id: "darkhan-uul", name: "Дархан", province: "Дархан-Уул аймаг", latin: "darkhan darkhan-uul", lat: 49.4867, lng: 105.9228 },
  { id: "dornogovi", name: "Сайншанд", province: "Дорноговь аймаг", latin: "sainshand dornogovi dornogobi", lat: 44.8917, lng: 110.14 },
  { id: "dornod", name: "Чойбалсан", province: "Дорнод аймаг", latin: "choibalsan dornod", lat: 48.0706, lng: 114.5228 },
  { id: "dundgovi", name: "Мандалговь", province: "Дундговь аймаг", latin: "mandalgovi dundgovi", lat: 45.7625, lng: 106.2708 },
  { id: "zavkhan", name: "Улиастай", province: "Завхан аймаг", latin: "uliastai zavkhan", lat: 47.7417, lng: 96.8444 },
  { id: "orkhon", name: "Эрдэнэт", province: "Орхон аймаг", latin: "erdenet orkhon", lat: 49.0278, lng: 104.0444 },
  { id: "uvurkhangai", name: "Арвайхээр", province: "Өвөрхангай аймаг", latin: "arvaikheer uvurkhangai ovorkhangai", lat: 46.2639, lng: 102.775 },
  { id: "umnugovi", name: "Даланзадгад", province: "Өмнөговь аймаг", latin: "dalanzadgad umnugovi omnogovi", lat: 43.5708, lng: 104.425 },
  { id: "sukhbaatar", name: "Баруун-Урт", province: "Сүхбаатар аймаг", latin: "baruun-urt sukhbaatar", lat: 46.6806, lng: 113.2792 },
  { id: "selenge", name: "Сүхбаатар", province: "Сэлэнгэ аймаг", latin: "sukhbaatar selenge", lat: 50.2314, lng: 106.2078 },
  { id: "tuv", name: "Зуунмод", province: "Төв аймаг", latin: "zuunmod tuv tov", lat: 47.7069, lng: 106.9528 },
  { id: "uvs", name: "Улаангом", province: "Увс аймаг", latin: "ulaangom uvs", lat: 49.9811, lng: 92.0667 },
  { id: "khovd", name: "Ховд", province: "Ховд аймаг", latin: "khovd hovd", lat: 48.0056, lng: 91.6419 },
  { id: "khuvsgul", name: "Мөрөн", province: "Хөвсгөл аймаг", latin: "murun moron khuvsgul khovsgol", lat: 49.6342, lng: 100.1625 },
  { id: "khentii", name: "Чингис хот", province: "Хэнтий аймаг", latin: "chinggis khot undurkhaan ondorkhaan khentii", lat: 47.3194, lng: 110.6556 },
];

/**
 * Улаанбаатараас (Сүхбаатарын талбай орчим) аймгийн төв хүртэлх авто замын зай, км.
 * OpenStreetMap-ийн замын сүлжээгээр OSRM (router.project-osrm.org) ашиглан 2026 оны 11-р сард тооцов.
 * Шулуун зай биш. Википедиад иш татсан тоонуудаас ихэнхдээ ±5%-иар зөрнө; хуучин тоонууд шороон
 * замын чиглэлээр тооцогдсон байх магадлалтай (жишээ нь Чойбалсан: засмал замаар ~757 км, хуучин тоо ~670 км).
 */
export const ROAD_KM_FROM_UB: Readonly<Record<string, number>> = {
  arkhangai: 479,
  "bayan-ulgii": 1618,
  bayankhongor: 643,
  bulgan: 390,
  "govi-altai": 1025,
  govisumber: 225,
  "darkhan-uul": 227,
  dornogovi: 452,
  dornod: 757,
  dundgovi: 273,
  zavkhan: 1013,
  orkhon: 335,
  uvurkhangai: 433,
  umnugovi: 577,
  sukhbaatar: 561,
  selenge: 322,
  tuv: 44,
  uvs: 1372,
  khovd: 1466,
  khuvsgul: 731,
  khentii: 335,
};

/**
 * Аймгийн төв ба нийслэлийн pin-ий цэгийн далайн түвшнээс дээших өндөр, м.
 * Open-Meteo Elevation API (Copernicus DEM 90 м) — газрын зургийн картын өндөршилтэй ижил эх сурвалж.
 * 2026 оны 11-р сард татав; нүүр хуудсанд интернэтгүйгээр шууд харуулахад зориулав.
 */
export const ELEVATION_M: Readonly<Record<string, number>> = {
  ulaanbaatar: 1298,
  arkhangai: 1703,
  "bayan-ulgii": 1719,
  bayankhongor: 1879,
  bulgan: 1206,
  "govi-altai": 2161,
  govisumber: 1285,
  "darkhan-uul": 685,
  dornogovi: 958,
  dornod: 747,
  dundgovi: 1424,
  zavkhan: 1757,
  orkhon: 1348,
  uvurkhangai: 1838,
  umnugovi: 1473,
  sukhbaatar: 993,
  selenge: 619,
  tuv: 1517,
  uvs: 937,
  khovd: 1397,
  khuvsgul: 1280,
  khentii: 1031,
};

/**
 * Цэг аймгийн төвийн (pin-ий) байршилтай давхцаж байвал тэр төвийг буцаана.
 * Pin дээр дарах, хайлтаас сонгох, сүүлд хайсан болон хуваалцсан холбоосоор нээх бүгд ижил координаттай.
 */
export function findCenterAt(lat: number, lng: number): AimagCenter | undefined {
  const EPS = 0.0005; // ≈50 м
  return AIMAG_CENTERS.find((c) => Math.abs(c.lat - lat) < EPS && Math.abs(c.lng - lng) < EPS);
}

export function matchesAimag(a: AimagCenter, queryLower: string): boolean {
  if (!queryLower) return true;
  return (
    a.name.toLowerCase().includes(queryLower) ||
    a.province.toLowerCase().includes(queryLower) ||
    a.latin.includes(queryLower)
  );
}
