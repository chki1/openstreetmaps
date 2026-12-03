import type { NextRequest } from "next/server";
import { isInMongolia } from "../../../lib/geo/mongolia";
import { parseW3W } from "../../../lib/geo/w3w";

/**
 * what3words-ийн proxy. API түлхүүр (W3W_API_KEY) зөвхөн серверт байна.
 *
 *   GET /api/w3w?lat=47.9&lng=106.9   → координатаас 3 үгт хаяг   (what3words-ийн төлбөртэй багц шаардлагатай)
 *   GET /api/w3w?words=үг.үг.үг       → 3 үгт хаягаас координат   (төлбөртэй багц шаардлагатай)
 *   GET /api/w3w?suggest=үг.үг.ү      → бичих зуур санал болгох    (үнэгүй багцад багтдаг)
 *
 * Тохиргоо (.env.local):
 *   W3W_API_KEY=...       what3words developer түлхүүр
 *   W3W_LANGUAGE=mn       хаягийн хэл (дэмжигдэхгүй бол англи руу автоматаар шилжинэ)
 */

const W3W_API = "https://api.what3words.com/v3";

const MESSAGES: Record<string, string> = {
  NotConfigured: "what3words идэвхжээгүй байна. Серверт W3W_API_KEY тохируулна уу.",
  InvalidKey: "what3words API түлхүүр буруу байна.",
  PlanRestricted:
    "Энэ үйлдэл таны what3words багцад ороогүй байна. Координат ба 3 үгт хаягийн хооронд хөрвүүлэхэд төлбөртэй багц шаардлагатай.",
  QuotaExceeded: "what3words хүсэлтийн хязгаар хэтэрсэн байна. Түр хүлээгээд дахин оролдоно уу.",
  BadInput: "Хүсэлтийн утга буруу байна.",
  BadWords: "3 үгт хаяг буруу байна. Жишээ: ///үг.үг.үг",
  OutsideMongolia: "Байршил Монгол Улсын нутаг дэвсгэрт хамаарахгүй байна.",
  Upstream: "what3words үйлчилгээ хариу өгсөнгүй. Дараа дахин оролдоно уу.",
};

type Json = Record<string, unknown>;
type Upstream = { ok: true; body: Json } | { ok: false; status: number; code: string; message: string };

function asObject(v: unknown): Json | null {
  return v !== null && typeof v === "object" && !Array.isArray(v) ? (v as Json) : null;
}

function text(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

function fail(status: number, code: string, message?: string): Response {
  return Response.json(
    { error: { code, message: message ?? MESSAGES[code] ?? MESSAGES.Upstream } },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

function ok(body: Json, maxAgeSeconds: number): Response {
  return Response.json(body, { headers: { "Cache-Control": `private, max-age=${maxAgeSeconds}` } });
}

async function upstream(path: string, params: Record<string, string>, key: string): Promise<Upstream> {
  const url = `${W3W_API}/${path}?${new URLSearchParams({ ...params, format: "json" }).toString()}`;
  let res: Response;
  try {
    res = await fetch(url, {
      headers: { "X-Api-Key": key, Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    return { ok: false, status: 504, code: "Upstream", message: MESSAGES.Upstream };
  }
  const body = asObject(await res.json().catch(() => null));
  const error = asObject(body?.error);
  if (res.ok && body && !error) return { ok: true, body };

  const code = text(error?.code) ?? "";
  if (res.status === 401 || code === "InvalidKey" || code === "MissingKey") {
    return { ok: false, status: 401, code: "InvalidKey", message: MESSAGES.InvalidKey };
  }
  if (res.status === 402 || res.status === 403) {
    return { ok: false, status: 403, code: "PlanRestricted", message: MESSAGES.PlanRestricted };
  }
  if (res.status === 429) return { ok: false, status: 429, code: "QuotaExceeded", message: MESSAGES.QuotaExceeded };
  return {
    ok: false,
    status: res.status >= 400 && res.status < 500 ? 400 : 502,
    code: code || "Upstream",
    message: text(error?.message) ?? MESSAGES.Upstream,
  };
}

/** Тохируулсан хэлээр (анхдагч нь монгол) оролдож, дэмжигдэхгүй бол англиар дахин авна. */
async function withLanguage(path: string, params: Record<string, string>, key: string): Promise<Upstream> {
  const language = process.env.W3W_LANGUAGE?.trim() || "mn";
  const first = await upstream(path, { ...params, language }, key);
  if (!first.ok && first.code === "BadLanguage" && language !== "en") {
    return upstream(path, { ...params, language: "en" }, key);
  }
  return first;
}

export async function GET(request: NextRequest): Promise<Response> {
  const key = process.env.W3W_API_KEY?.trim();
  if (!key) return fail(501, "NotConfigured");

  const sp = request.nextUrl.searchParams;

  // --- AutoSuggest ---
  const suggest = sp.get("suggest");
  if (suggest !== null) {
    const input = suggest.trim().replace(/^\/{1,3}/, "").toLowerCase().slice(0, 100);
    if (!/^[\p{L}\p{M}]+[.｡。][\p{L}\p{M}]+[.｡。][\p{L}\p{M}]+$/u.test(input)) return ok({ suggestions: [] }, 60);
    const params: Record<string, string> = { input, "clip-to-country": "MN", "n-results": "5" };
    const focusLat = Number(sp.get("focusLat") ?? NaN);
    const focusLng = Number(sp.get("focusLng") ?? NaN);
    if (isInMongolia(focusLat, focusLng, 5)) params.focus = `${focusLat.toFixed(4)},${focusLng.toFixed(4)}`;

    const r = await withLanguage("autosuggest", params, key);
    if (!r.ok) return fail(r.status, r.code, r.message);
    const list = Array.isArray(r.body.suggestions) ? r.body.suggestions : [];
    const suggestions = list.flatMap((item) => {
      const o = asObject(item);
      const words = text(o?.words);
      return words ? [{ words, nearestPlace: text(o?.nearestPlace) }] : [];
    });
    return ok({ suggestions }, 300);
  }

  // --- 3 үгт хаяг → координат ---
  const wordsParam = sp.get("words");
  if (wordsParam !== null) {
    const words = parseW3W(wordsParam);
    if (!words) return fail(400, "BadWords");
    const r = await upstream("convert-to-coordinates", { words }, key);
    if (!r.ok) return fail(r.status, r.code, r.message);
    const coords = asObject(r.body.coordinates);
    const lat = Number(coords?.lat);
    const lng = Number(coords?.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return fail(502, "Upstream");
    if (!isInMongolia(lat, lng, 2)) return fail(422, "OutsideMongolia");
    return ok({ words: text(r.body.words) ?? words, nearestPlace: text(r.body.nearestPlace), lat, lng }, 86400);
  }

  // --- Координат → 3 үгт хаяг ---
  const latRaw = sp.get("lat");
  const lngRaw = sp.get("lng");
  const lat = Number(latRaw);
  const lng = Number(lngRaw);
  if (latRaw === null || lngRaw === null || !Number.isFinite(lat) || !Number.isFinite(lng)) return fail(400, "BadInput");
  if (!isInMongolia(lat, lng, 2)) return fail(422, "OutsideMongolia");

  const r = await withLanguage("convert-to-3wa", { coordinates: `${lat.toFixed(6)},${lng.toFixed(6)}` }, key);
  if (!r.ok) return fail(r.status, r.code, r.message);
  const words = text(r.body.words);
  if (!words) return fail(502, "Upstream");
  return ok({ words, nearestPlace: text(r.body.nearestPlace), language: text(r.body.language) }, 86400);
}
