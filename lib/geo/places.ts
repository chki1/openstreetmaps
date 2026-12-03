// Аймгийн төвүүд ба нийслэлийн байршил. Жишээ (зохиомол) цэгүүдийг аймаг бүрт хуваарилахад
// (lib/geo/fictional-points.ts) ашиглагдана; газрын зураг дээр тусдаа pin-ээр харагдахгүй.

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
