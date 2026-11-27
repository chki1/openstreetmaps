// what3words хаягийн текстийг шалгах туслах функцууд. Сервер (API route) болон хөтөч хоёулаа ашиглана.

// what3words нь хэлнээс хамааран өөр өөр цэг тэмдэгт ашиглаж болно.
const SEPARATORS = /[.｡。･・︒។։။۔።।]/;
const WORD = /^[\p{L}\p{M}]{1,30}$/u;

function stripPrefix(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\/(www\.)?(what3words\.com|w3w\.co)\//, "")
    .replace(/^\/{1,3}/, "");
}

/** Бүтэн 3 үгт хаяг бол "үг.үг.үг" хэлбэрээр буцаана, үгүй бол null. */
export function parseW3W(input: string): string | null {
  const parts = stripPrefix(input).split(SEPARATORS);
  if (parts.length !== 3 || !parts.every((p) => WORD.test(p))) return null;
  return parts.join(".");
}

/**
 * AutoSuggest-д илгээж болох эсэх: эхний хоёр үг бүтэн, гурав дахь нь дор хаяж нэг үсэгтэй.
 * Тохирвол цэвэрлэсэн текстийг буцаана.
 */
export function w3wSuggestInput(input: string): string | null {
  // Гурав дахь үг хэсэгчилсэн байж болох тул бүтэн хаягийн шалгалттай ижил дүрэм хангалттай.
  return parseW3W(input);
}

/** Хэрэглэгч what3words хаяг бичиж эхэлсэн эсэх ("///" эсвэл "үг.үг."). */
export function looksLikeW3W(input: string): boolean {
  const s = input.trim();
  return s.startsWith("///") || /^[\p{L}\p{M}]+[.｡。][\p{L}\p{M}]+[.｡。]/u.test(s);
}
