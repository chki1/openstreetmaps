// Цэгийн тооны шатлал: газрын зураг дээрх бөөгнөрөл ба тайлбарын хүснэгт нэг өнгөний хуваарь ашиглана.

export type RankStep = {
  min: number;
  /** Дээд хязгаар; сүүлийн шатанд хязгааргүй (null). */
  max: number | null;
  color: string;
  /** Өнгөн дээрх тооны текстийн өнгө (уншигдахуйц тодосгол). */
  ink: string;
  label: string;
};

export const RANK_STEPS: readonly RankStep[] = [
  { min: 1, max: 9, color: "#fcce25", ink: "#1d1d1f", label: "1–9" },
  { min: 10, max: 19, color: "#f89540", ink: "#1d1d1f", label: "10–19" },
  // Цагаан тоо энэ өнгөн дээр 3.4:1 л байдаг; бараан нь 5.0:1 (жижиг текстэд 4.5:1 шаардлагатай).
  { min: 20, max: 39, color: "#e16462", ink: "#1d1d1f", label: "20–39" },
  { min: 40, max: 59, color: "#b52f8c", ink: "#ffffff", label: "40–59" },
  { min: 60, max: 99, color: "#7e03a8", ink: "#ffffff", label: "60–99" },
  { min: 100, max: null, color: "#41049d", ink: "#ffffff", label: "100+" },
];

/** Тоонд харгалзах шатны индекс (0..5). 1-ээс бага тоо 0 шатанд орно. */
export function rankIndex(count: number): number {
  for (let i = RANK_STEPS.length - 1; i > 0; i--) {
    if (count >= RANK_STEPS[i].min) return i;
  }
  return 0;
}
