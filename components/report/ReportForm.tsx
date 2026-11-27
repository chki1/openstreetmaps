"use client";

import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { isInMongolia } from "../../lib/geo/mongolia";
import type { PlaceInfo } from "../../lib/geo/services";
import {
  CATEGORY_HINTS,
  CATEGORY_LABELS,
  EMERGENCY_NUMBERS,
  LEVEL_COLORS,
  LEVEL_LABELS,
  ONGOING_LABELS,
  SOURCE_LABELS,
} from "../../lib/risk/labels";
import { formatBytes, formatCoordinate, formatCount, formatDate } from "../../lib/risk/format";
import { RISK_CATEGORIES, RISK_LEVELS, RISK_ONGOING, RISK_SOURCES } from "../../lib/risk/types";
import {
  MAX_ATTACHMENTS,
  validateAttachments,
  validateReport,
  type ReportDraft,
  type ReportField,
} from "../../lib/risk/validate";
import { CategoryGlyph } from "../risk/CategoryGlyph";
import { IconCheck, IconMap, IconUpload } from "../ui/icons";
import { buttonClass, inputClass } from "../ui/ui";

// Leaflet нь window-д тулгуурладаг тул зөвхөн browser дээр ачаална.
const LocationPicker = dynamic(() => import("./LocationPicker"), {
  ssr: false,
  loading: () => (
    <div className="flex h-72 items-center justify-center rounded-xl border border-line bg-sunken text-sm text-muted sm:h-96">
      Газрын зураг ачаалж байна…
    </div>
  ),
});

const STEPS = [
  { title: "Төрөл ба тайлбар", fields: ["category", "title", "description", "level"] },
  { title: "Байршил", fields: ["lat", "lng", "province", "district", "subdistrict"] },
  {
    title: "Нөлөөлөл",
    fields: ["occurredAt", "ongoing", "lifeThreat", "affectedPeople", "affectedAreaHa", "actionsTaken"],
  },
  { title: "Эх сурвалж, хавсралт", fields: ["source", "organization", "reporterName", "reporterPhone"] },
  { title: "Шалгаад илгээх", fields: [] },
] as const satisfies readonly { title: string; fields: readonly ReportField[] }[];

const NO_ATTEMPTS: boolean[] = STEPS.map(() => false);

const EMPTY_DRAFT: ReportDraft = {
  category: "",
  title: "",
  description: "",
  lat: "",
  lng: "",
  province: "",
  district: "",
  subdistrict: "",
  level: "",
  occurredAt: "",
  ongoing: "unknown",
  lifeThreat: "",
  affectedPeople: "",
  affectedAreaHa: "",
  source: "",
  actionsTaken: "",
  organization: "",
  reporterName: "",
  reporterPhone: "",
};

const ADMIN_FIELDS = ["province", "district", "subdistrict"] as const;
type AdminField = (typeof ADMIN_FIELDS)[number];

// --- URL-аас урьдчилан бөглөх (газрын зургийн "Мэдээлэх" товчноос: /report?lat=..&lng=..&province=..) ---

const COORD = /^-?\d{1,3}(\.\d+)?$/;

function draftFromParams(params: { get(name: string): string | null }): ReportDraft {
  const draft = { ...EMPTY_DRAFT };
  const lat = params.get("lat")?.trim() ?? "";
  const lng = params.get("lng")?.trim() ?? "";
  if (COORD.test(lat) && COORD.test(lng) && isInMongolia(Number(lat), Number(lng), 1.5)) {
    draft.lat = lat;
    draft.lng = lng;
  }
  for (const f of ADMIN_FIELDS) {
    const v = params.get(f)?.trim();
    if (v) draft[f] = v.slice(0, 100);
  }
  const category = params.get("category");
  if (category && (RISK_CATEGORIES as readonly string[]).includes(category)) draft.category = category;
  return draft;
}

// --- Ноорог: энэ төхөөрөмжийн localStorage-д хадгална (хавсралт файлаас бусад) ---

const DRAFT_KEY = "report:draft:v1";
type SavedDraft = { draft: ReportDraft; step: number; savedAt: number };

function sameDraft(a: ReportDraft, b: ReportDraft): boolean {
  return (Object.keys(EMPTY_DRAFT) as (keyof ReportDraft)[]).every((k) => a[k] === b[k]);
}

function parseSaved(raw: string | null): SavedDraft | null {
  if (!raw) return null;
  try {
    const v: unknown = JSON.parse(raw);
    if (!v || typeof v !== "object") return null;
    const o = v as Record<string, unknown>;
    const d = o.draft;
    if (!d || typeof d !== "object") return null;
    const fields = d as Record<string, unknown>;
    const draft = { ...EMPTY_DRAFT };
    for (const k of Object.keys(EMPTY_DRAFT) as (keyof ReportDraft)[]) {
      const value = fields[k];
      if (typeof value === "string") draft[k] = value.slice(0, 2200);
    }
    const step = typeof o.step === "number" && o.step >= 0 && o.step < STEPS.length ? Math.floor(o.step) : 0;
    const savedAt = typeof o.savedAt === "number" ? o.savedAt : 0;
    return { draft, step, savedAt };
  } catch {
    return null;
  }
}

function subscribeStorage(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

function readSavedRaw(): string | null {
  try {
    return window.localStorage.getItem(DRAFT_KEY);
  } catch {
    return null;
  }
}

function formatSavedAt(ms: number): string {
  if (!ms) return "";
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// Сонголтын хавтан: radio нь нуугдмал боловч гарын товчлуураар ажиллана.
const CHOICE_TILE =
  "relative flex cursor-pointer items-center gap-3 rounded-xl border border-line-strong bg-surface px-3.5 py-3 text-[15px] text-ink transition-colors hover:border-ink/40 has-checked:border-accent has-checked:bg-accent-soft has-checked:ring-1 has-checked:ring-accent has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent";

export default function ReportForm() {
  const params = useSearchParams();
  const [initialDraft] = useState<ReportDraft>(() => draftFromParams(params));
  const fromMap = initialDraft.lat !== "";
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<ReportDraft>(initialDraft);
  const [files, setFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [attempted, setAttempted] = useState<boolean[]>(NO_ATTEMPTS);

  const result = useMemo(() => validateReport(draft), [draft]);
  const errors = result.errors;

  // Байршил сонгогчид зөвхөн координат хэрэгтэй: бусад талбар дутуу байсан ч pin-ийг харуулна.
  const latNum = COORD.test(draft.lat.trim()) ? Number(draft.lat) : null;
  const lngNum = COORD.test(draft.lng.trim()) ? Number(draft.lng) : null;
  const lat = latNum !== null && lngNum !== null ? latNum : null;
  const lng = latNum !== null && lngNum !== null ? lngNum : null;

  // --- Ноорог хадгалах / сэргээх ---
  const savedRaw = useSyncExternalStore(subscribeStorage, readSavedRaw, () => null);
  const saved = useMemo(() => parseSaved(savedRaw), [savedRaw]);
  const [restoreDismissed, setRestoreDismissed] = useState(false);
  const pristine = sameDraft(draft, initialDraft);
  const offerRestore = !!saved && !restoreDismissed && pristine && !sameDraft(saved.draft, initialDraft);

  useEffect(() => {
    if (sameDraft(draft, initialDraft)) return;
    const timer = window.setTimeout(() => {
      try {
        window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ draft, step, savedAt: Date.now() }));
      } catch {
        // Хадгалах зай байхгүй эсвэл хувийн горим: ноорог хадгалагдахгүй.
      }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [draft, step, initialDraft]);

  function restoreDraft() {
    if (!saved) return;
    setDraft(fromMap ? { ...saved.draft, lat: initialDraft.lat, lng: initialDraft.lng } : saved.draft);
    setStep(saved.step);
    setRestoreDismissed(true);
  }

  function discardDraft() {
    try {
      window.localStorage.removeItem(DRAFT_KEY);
    } catch {
      // Хадгалах сан хандах боломжгүй: алгасна.
    }
    setRestoreDismissed(true);
  }

  function startOver() {
    discardDraft();
    setDraft(EMPTY_DRAFT);
    setFiles([]);
    setFileError(null);
    setAttempted(NO_ATTEMPTS);
    setAutoFilled({});
    setStep(0);
  }

  // --- Газрын зургаас хаяг тодорхойлогдоход аймаг, сум, хороог бөглөнө ---
  // Хэрэглэгчийн өөрөө бичсэн утгыг дарж бичихгүй: зөвхөн хоосон эсвэл өмнө нь автоматаар бөглөсөн талбар.
  const [autoFilled, setAutoFilled] = useState<Partial<Record<AdminField, string>>>({});
  const latestRef = useRef({ draft, autoFilled });
  useEffect(() => {
    latestRef.current = { draft, autoFilled };
  });

  function handleResolve(info: PlaceInfo) {
    const { draft: d, autoFilled: prev } = latestRef.current;
    const patch: Partial<Record<AdminField, string>> = {};
    for (const f of ADMIN_FIELDS) {
      const value = info[f];
      if (!value) continue;
      const currentValue = d[f].trim();
      if (currentValue === "" || currentValue === prev[f]) patch[f] = value.slice(0, 100);
    }
    if (Object.keys(patch).length === 0) return;
    setDraft((cur) => ({ ...cur, ...patch }));
    setAutoFilled((a) => ({ ...a, ...patch }));
  }

  function autoHint(f: AdminField): string | undefined {
    return autoFilled[f] && draft[f] === autoFilled[f] ? "Газрын зургаас автоматаар бөглөсөн" : undefined;
  }

  function update<K extends keyof ReportDraft>(key: K, value: ReportDraft[K]) {
    setDraft((d) => ({ ...d, [key]: value }));
  }

  function errorFor(field: ReportField): string | undefined {
    const stepIndex = STEPS.findIndex((s) => (s.fields as readonly ReportField[]).includes(field));
    const shown = attempted[stepIndex] || stepIndex === STEPS.length - 1;
    return shown ? errors[field] : undefined;
  }

  function goNext() {
    const current = STEPS[step];
    const stepHasErrors = (current.fields as readonly ReportField[]).some((f) => errors[f]);
    setAttempted((a) => a.map((v, i) => (i === step ? true : v)));
    if (!stepHasErrors) setStep((s) => Math.min(s + 1, STEPS.length - 1));
  }

  function onFilesChange(list: FileList | null) {
    const selected = list ? Array.from(list) : [];
    const problem = validateAttachments(selected);
    setFileError(problem);
    setFiles(problem ? [] : selected);
  }

  return (
    <div className="flex flex-col gap-7">
      {offerRestore && saved && (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-2xl border border-accent/30 bg-accent-soft p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="text-[15px] text-ink">
            <span className="font-semibold">Дуусаагүй ноорог байна.</span>{" "}
            <span className="text-muted">{formatSavedAt(saved.savedAt)}-нд хадгалсан.</span>
          </p>
          <div className="flex shrink-0 gap-2">
            <button type="button" onClick={discardDraft} className={buttonClass("ghost", "sm")}>
              Устгах
            </button>
            <button type="button" onClick={restoreDraft} className={buttonClass("primary", "sm")}>
              Үргэлжлүүлэх
            </button>
          </div>
        </div>
      )}

      <Stepper step={step} />

      {step === 0 && (
        <div className="flex flex-col gap-6">
          <ChoiceGroup legend="Эрсдлийн төрөл" error={errorFor("category")}>
            <div className="grid gap-2 sm:grid-cols-2">
              {RISK_CATEGORIES.map((c) => (
                <label key={c} className={CHOICE_TILE}>
                  <input
                    type="radio"
                    name="category"
                    value={c}
                    checked={draft.category === c}
                    onChange={() => update("category", c)}
                    className="sr-only"
                  />
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-sunken ring-1 ring-line">
                    <CategoryGlyph category={c} size={16} />
                  </span>
                  <span className="min-w-0">
                    <span className="block leading-snug">{CATEGORY_LABELS[c]}</span>
                    <span className="mt-0.5 block text-[12px] leading-snug text-muted">{CATEGORY_HINTS[c]}</span>
                  </span>
                </label>
              ))}
            </div>
          </ChoiceGroup>

          <TextField id="title" label="Гарчиг" error={errorFor("title")} hint="5–120 тэмдэгт">
            <input
              id="title"
              type="text"
              value={draft.title}
              maxLength={200}
              onChange={(e) => update("title", e.target.value)}
              className={inputClass}
              aria-invalid={!!errorFor("title")}
            />
          </TextField>
          <TextField
            id="description"
            label="Тайлбар"
            error={errorFor("description")}
            hint={`${draft.description.trim().length}/2000, хамгийн багадаа 20 тэмдэгт`}
          >
            <textarea
              id="description"
              rows={5}
              value={draft.description}
              maxLength={2200}
              onChange={(e) => update("description", e.target.value)}
              className={`${inputClass} min-h-32 resize-y leading-relaxed`}
              aria-invalid={!!errorFor("description")}
            />
          </TextField>

          <ChoiceGroup legend="Эрсдлийн түвшин (урьдчилсан)" error={errorFor("level")}>
            <div className="grid grid-cols-3 gap-2">
              {RISK_LEVELS.map((l) => (
                <label key={l} className={`${CHOICE_TILE} justify-center`}>
                  <input
                    type="radio"
                    name="level"
                    value={l}
                    checked={draft.level === l}
                    onChange={() => update("level", l)}
                    className="sr-only"
                  />
                  <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: LEVEL_COLORS[l] }} aria-hidden="true" />
                  {LEVEL_LABELS[l]}
                </label>
              ))}
            </div>
          </ChoiceGroup>
        </div>
      )}

      {step === 1 && (
        <fieldset className="flex flex-col gap-5">
          <legend className="sr-only">Байршил</legend>
          {fromMap && draft.lat === initialDraft.lat && draft.lng === initialDraft.lng ? (
            <p className="flex items-center gap-2 rounded-xl bg-accent-soft px-3.5 py-2.5 text-[14px] text-ink">
              <IconMap size={16} className="shrink-0 text-accent" />
              Газрын зураг дээр сонгосон байршлыг оруулсан. Хэрэгтэй бол өөрчилнө үү.
            </p>
          ) : (
            <p className="text-[15px] text-muted">
              Газрын зураг дээр дарах, хайх, өөрийн байршлыг ашиглах эсвэл координатыг гараар оруулна уу. Аймаг,
              сум, хороо автоматаар бөглөгдөнө.
            </p>
          )}
          <LocationPicker
            lat={lat}
            lng={lng}
            onPick={(la, ln) => {
              setDraft((d) => ({ ...d, lat: String(la), lng: String(ln) }));
            }}
            onResolve={handleResolve}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField id="lat" label="Өргөрөг (lat)" error={errorFor("lat")}>
              <input
                id="lat"
                inputMode="decimal"
                value={draft.lat}
                onChange={(e) => update("lat", e.target.value)}
                placeholder="47.9186"
                className={`${inputClass} tabular-nums`}
                aria-invalid={!!errorFor("lat")}
              />
            </TextField>
            <TextField id="lng" label="Уртраг (lng)" error={errorFor("lng")}>
              <input
                id="lng"
                inputMode="decimal"
                value={draft.lng}
                onChange={(e) => update("lng", e.target.value)}
                placeholder="106.9177"
                className={`${inputClass} tabular-nums`}
                aria-invalid={!!errorFor("lng")}
              />
            </TextField>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <TextField id="province" label="Аймаг / нийслэл" error={errorFor("province")} hint={autoHint("province")}>
              <input
                id="province"
                value={draft.province}
                onChange={(e) => update("province", e.target.value)}
                className={inputClass}
                aria-invalid={!!errorFor("province")}
              />
            </TextField>
            <TextField id="district" label="Сум / дүүрэг" error={errorFor("district")} hint={autoHint("district")}>
              <input
                id="district"
                value={draft.district}
                onChange={(e) => update("district", e.target.value)}
                className={inputClass}
                aria-invalid={!!errorFor("district")}
              />
            </TextField>
            <TextField id="subdistrict" label="Баг / хороо" error={errorFor("subdistrict")} hint={autoHint("subdistrict")}>
              <input
                id="subdistrict"
                value={draft.subdistrict}
                onChange={(e) => update("subdistrict", e.target.value)}
                className={inputClass}
                aria-invalid={!!errorFor("subdistrict")}
              />
            </TextField>
          </div>
        </fieldset>
      )}

      {step === 2 && (
        <fieldset className="flex flex-col gap-6">
          <legend className="sr-only">Нөлөөлөл</legend>

          <label
            className={`flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3.5 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent ${
              draft.lifeThreat === "yes" ? "border-danger bg-danger-soft" : "border-line-strong hover:border-ink/40"
            }`}
          >
            <input
              type="checkbox"
              checked={draft.lifeThreat === "yes"}
              onChange={(e) => update("lifeThreat", e.target.checked ? "yes" : "")}
              className="mt-0.5 h-5 w-5 shrink-0 accent-danger"
            />
            <span>
              <span className="block text-[15px] font-medium text-ink">
                Хүний амь нас, эрүүл мэндэд шууд аюул учруулж байна
              </span>
              <span className="mt-0.5 block text-[13px] text-muted">
                Тэмдэглэвэл бүртгэл нэн тэргүүнд хянагдана.
              </span>
            </span>
          </label>

          {draft.lifeThreat === "yes" && (
            <div role="alert" className="rounded-xl border border-danger/40 bg-danger-soft p-4">
              <p className="text-[15px] font-semibold text-danger">
                Амь нас аюулд байвал энэ маягтыг хүлээлгүй яаралтай дугаарт залгана уу.
              </p>
              <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {EMERGENCY_NUMBERS.map((e) => (
                  <li key={e.number}>
                    <a
                      href={`tel:${e.number}`}
                      className="flex flex-col rounded-lg bg-surface px-3 py-2 ring-1 ring-danger/30 hover:ring-danger"
                    >
                      <span className="text-lg font-semibold tabular-nums text-ink">{e.number}</span>
                      <span className="text-[12px] text-muted">{e.label}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <ChoiceGroup legend="Аюул одоо үргэлжилж байна уу?" error={errorFor("ongoing")}>
            <div className="grid grid-cols-3 gap-2">
              {RISK_ONGOING.map((o) => (
                <label key={o} className={`${CHOICE_TILE} justify-center text-center`}>
                  <input
                    type="radio"
                    name="ongoing"
                    value={o}
                    checked={draft.ongoing === o}
                    onChange={() => update("ongoing", o)}
                    className="sr-only"
                  />
                  {ONGOING_LABELS[o]}
                </label>
              ))}
            </div>
          </ChoiceGroup>

          <TextField id="occurredAt" label="Тохиолдсон огноо" error={errorFor("occurredAt")} hint="Мэдэхгүй бол хоосон үлдээнэ.">
            <input
              id="occurredAt"
              type="date"
              value={draft.occurredAt}
              min="1900-01-01"
              onChange={(e) => update("occurredAt", e.target.value)}
              className={`${inputClass} tabular-nums sm:max-w-60`}
              aria-invalid={!!errorFor("occurredAt")}
            />
          </TextField>

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id="affectedPeople"
              label="Өртсөн хүний тоо"
              error={errorFor("affectedPeople")}
              hint="Ойролцоо тоо байж болно."
            >
              <input
                id="affectedPeople"
                inputMode="numeric"
                value={draft.affectedPeople}
                maxLength={12}
                placeholder="Жишээ: 120"
                onChange={(e) => update("affectedPeople", e.target.value)}
                className={`${inputClass} tabular-nums`}
                aria-invalid={!!errorFor("affectedPeople")}
              />
            </TextField>
            <TextField
              id="affectedAreaHa"
              label="Өртсөн талбай (га)"
              error={errorFor("affectedAreaHa")}
              hint="1 га = 10,000 м². Бэлчээр, тариалан, ой гэх мэт."
            >
              <input
                id="affectedAreaHa"
                inputMode="decimal"
                value={draft.affectedAreaHa}
                maxLength={14}
                placeholder="Жишээ: 35.5"
                onChange={(e) => update("affectedAreaHa", e.target.value)}
                className={`${inputClass} tabular-nums`}
                aria-invalid={!!errorFor("affectedAreaHa")}
              />
            </TextField>
          </div>

          <TextField
            id="actionsTaken"
            label="Авсан арга хэмжээ"
            error={errorFor("actionsTaken")}
            hint="Заавал биш. Жишээ: оршин суугчдыг түр нүүлгэсэн, замыг хаасан."
          >
            <textarea
              id="actionsTaken"
              rows={3}
              value={draft.actionsTaken}
              maxLength={1100}
              onChange={(e) => update("actionsTaken", e.target.value)}
              className={`${inputClass} resize-y leading-relaxed`}
              aria-invalid={!!errorFor("actionsTaken")}
            />
          </TextField>
        </fieldset>
      )}

      {step === 3 && (
        <fieldset className="flex flex-col gap-6">
          <legend className="sr-only">Эх сурвалж, хавсралт, холбоо барих</legend>

          <ChoiceGroup legend="Энэ мэдээллийг хэрхэн мэдсэн бэ?" error={errorFor("source")}>
            <div className="grid gap-2 sm:grid-cols-2">
              {RISK_SOURCES.map((src) => (
                <label key={src} className={CHOICE_TILE}>
                  <input
                    type="radio"
                    name="source"
                    value={src}
                    checked={draft.source === src}
                    onChange={() => update("source", src)}
                    className="sr-only"
                  />
                  {SOURCE_LABELS[src]}
                </label>
              ))}
            </div>
          </ChoiceGroup>

          <TextField
            id="files"
            label="Зураг, баримт"
            hint={`Хамгийн ихдээ ${MAX_ATTACHMENTS} файл. JPEG, PNG, PDF, файл бүр 10 МБ хүртэл.`}
            error={fileError ?? undefined}
          >
            <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-line-strong bg-sunken/60 p-4 sm:flex-row sm:items-center">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-surface text-muted ring-1 ring-line">
                <IconUpload size={18} />
              </span>
              <input
                id="files"
                type="file"
                multiple
                accept="image/jpeg,image/png,application/pdf"
                onChange={(e) => onFilesChange(e.target.files)}
                className="w-full min-w-0 cursor-pointer text-sm text-muted file:mr-3 file:cursor-pointer file:rounded-full file:border file:border-line-strong file:bg-surface file:px-4 file:py-2 file:text-sm file:font-medium file:text-ink hover:file:bg-sunken"
              />
            </div>
          </TextField>
          {files.length > 0 && (
            <ul className="divide-y divide-line rounded-xl border border-line text-sm">
              {files.map((f) => (
                <li key={f.name} className="flex justify-between gap-3 px-4 py-2.5">
                  <span className="truncate text-ink">{f.name}</span>
                  <span className="shrink-0 tabular-nums text-muted">{formatBytes(f.size)}</span>
                </li>
              ))}
            </ul>
          )}
          <TextField id="organization" label="Хариуцах байгууллага" error={errorFor("organization")}>
            <input
              id="organization"
              value={draft.organization}
              onChange={(e) => update("organization", e.target.value)}
              className={inputClass}
              aria-invalid={!!errorFor("organization")}
            />
          </TextField>

          <div className="flex flex-col gap-4 rounded-xl border border-line p-4">
            <div>
              <p className="text-sm font-medium text-ink">Холбоо барих (заавал биш)</p>
              <p className="mt-0.5 text-[13px] text-muted">
                Нэмэлт мэдээлэл шаардлагатай үед хариуцах байгууллага холбогдоно. Олон нийтэд харагдахгүй.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField id="reporterName" label="Нэр" error={errorFor("reporterName")}>
                <input
                  id="reporterName"
                  value={draft.reporterName}
                  maxLength={120}
                  autoComplete="name"
                  onChange={(e) => update("reporterName", e.target.value)}
                  className={inputClass}
                  aria-invalid={!!errorFor("reporterName")}
                />
              </TextField>
              <TextField id="reporterPhone" label="Утас" error={errorFor("reporterPhone")}>
                <input
                  id="reporterPhone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel-national"
                  value={draft.reporterPhone}
                  maxLength={20}
                  placeholder="9911 2233"
                  onChange={(e) => update("reporterPhone", e.target.value)}
                  className={`${inputClass} tabular-nums`}
                  aria-invalid={!!errorFor("reporterPhone")}
                />
              </TextField>
            </div>
          </div>
        </fieldset>
      )}

      {step === 4 && (
        <section aria-labelledby="review-heading" className="flex flex-col gap-5">
          <h2 id="review-heading" className="text-[17px] font-semibold text-ink">
            Мэдээллээ шалгана уу
          </h2>
          {!result.ok && (
            <div role="alert" className="rounded-xl border border-danger/40 bg-danger-soft p-4 text-sm text-danger">
              <p className="mb-1 font-semibold">Дутуу эсвэл буруу талбар байна:</p>
              <ul className="list-disc pl-5">
                {Object.values(result.errors)
                  .filter((msg): msg is string => typeof msg === "string")
                  .map((msg) => (
                    <li key={msg}>{msg}</li>
                  ))}
              </ul>
            </div>
          )}
          <dl className="grid gap-x-6 gap-y-4 rounded-xl border border-line bg-sunken/50 p-4 text-[15px] sm:grid-cols-2 sm:p-5">
            <Review label="Төрөл" value={draft.category ? CATEGORY_LABELS[draft.category as keyof typeof CATEGORY_LABELS] : "—"} />
            <Review label="Түвшин" value={draft.level ? LEVEL_LABELS[draft.level as keyof typeof LEVEL_LABELS] : "—"} />
            <Review label="Гарчиг" value={draft.title || "—"} />
            <Review
              label="Координат"
              value={result.ok ? `${formatCoordinate(result.value.lat)}, ${formatCoordinate(result.value.lng)}` : "—"}
            />
            <Review
              label="Захиргаа"
              value={[draft.province, draft.district, draft.subdistrict].filter(Boolean).join(", ") || "—"}
            />
            <Review label="Хариуцах байгууллага" value={draft.organization || "—"} />
            <Review
              label="Амь насанд аюул"
              value={draft.lifeThreat === "yes" ? "Тийм, шууд аюултай" : "Тэмдэглээгүй"}
            />
            <Review
              label="Үргэлжилж байгаа эсэх"
              value={ONGOING_LABELS[draft.ongoing as keyof typeof ONGOING_LABELS] ?? "—"}
            />
            <Review label="Тохиолдсон огноо" value={draft.occurredAt ? formatDate(draft.occurredAt) : "—"} />
            <Review
              label="Өртсөн хүн, талбай"
              value={
                [
                  result.ok && result.value.affectedPeople !== null ? `${formatCount(result.value.affectedPeople)} хүн` : null,
                  result.ok && result.value.affectedAreaHa !== null ? `${formatCount(result.value.affectedAreaHa)} га` : null,
                ]
                  .filter(Boolean)
                  .join(", ") || "—"
              }
            />
            <Review label="Эх сурвалж" value={SOURCE_LABELS[draft.source as keyof typeof SOURCE_LABELS] ?? "—"} />
            <Review
              label="Холбоо барих"
              value={[draft.reporterName.trim(), draft.reporterPhone.trim()].filter(Boolean).join(", ") || "—"}
            />
            <Review label="Тайлбар" value={draft.description || "—"} wide />
            {draft.actionsTaken.trim() && <Review label="Авсан арга хэмжээ" value={draft.actionsTaken} wide />}
            <Review
              label="Хавсралт"
              value={files.length > 0 ? files.map((f) => f.name).join(", ") : "Хавсралт байхгүй"}
              wide
            />
          </dl>

          <div
            role="status"
            className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm leading-relaxed text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200"
          >
            Серверийн холболт (өгөгдлийн сан, нэвтрэлт, файл хадгалалт) одоогоор байхгүй тул бүртгэл
            илгээгдэхгүй. Холболт нэмэгдсэний дараа энэ товч идэвхжинэ.
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" disabled className={buttonClass("primary")}>
              Бүртгэл илгээх (холбогдоогүй)
            </button>
            <button type="button" onClick={startOver} className={buttonClass("ghost")}>
              Шинээр эхлэх
            </button>
          </div>
        </section>
      )}

      {!pristine && (
        <p className="-mb-3 flex items-center gap-1.5 text-[13px] text-muted">
          <IconCheck size={14} className="text-emerald-600 dark:text-emerald-400" />
          Ноорог энэ төхөөрөмжид автоматаар хадгалагдана.
        </p>
      )}
      <div className="flex items-center justify-between gap-3 border-t border-line pt-5">
        <button
          type="button"
          onClick={() => setStep((s) => Math.max(0, s - 1))}
          disabled={step === 0}
          className={buttonClass("secondary")}
        >
          Өмнөх
        </button>
        {step < STEPS.length - 1 && (
          <button type="button" onClick={goNext} className={buttonClass("primary")}>
            Дараагийн алхам
          </button>
        )}
      </div>
    </div>
  );
}

function Stepper({ step }: { step: number }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted sm:hidden" aria-hidden="true">
        Алхам {step + 1}/{STEPS.length}: <span className="font-semibold text-ink">{STEPS[step].title}</span>
      </p>
      <ol
        className="grid gap-2"
        style={{ gridTemplateColumns: `repeat(${STEPS.length}, minmax(0, 1fr))` }}
        aria-label="Алхмууд"
      >
        {STEPS.map((s, i) => (
          <li key={s.title} aria-current={i === step ? "step" : undefined} className="flex flex-col gap-2">
            <span
              aria-hidden="true"
              className={`h-1.5 rounded-full transition-colors ${i <= step ? "bg-accent" : "bg-line"}`}
            />
            <span
              className={`sr-only text-[13px] leading-snug sm:not-sr-only ${
                i === step ? "font-semibold text-ink" : i < step ? "text-ink/70" : "text-muted"
              }`}
            >
              {s.title}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function ChoiceGroup({ legend, error, children }: { legend: string; error?: string; children: ReactNode }) {
  const errorId = useId();
  return (
    <fieldset className="flex flex-col gap-2.5" aria-describedby={error ? errorId : undefined}>
      <legend className="mb-2.5 text-sm font-medium text-ink">{legend}</legend>
      {children}
      {error && (
        <p id={errorId} role="alert" className="text-[13px] text-danger">
          {error}
        </p>
      )}
    </fieldset>
  );
}

function TextField({
  id,
  label,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      {children}
      {hint && !error && <p className="text-[13px] text-muted">{hint}</p>}
      {error && (
        <p role="alert" className="text-[13px] text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

function Review({ label, value, wide = false }: { label: string; value: string; wide?: boolean }) {
  return (
    <div className={`min-w-0 ${wide ? "sm:col-span-2" : ""}`}>
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className="mt-0.5 break-words text-ink">{value}</dd>
    </div>
  );
}
