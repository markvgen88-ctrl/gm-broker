import { pool } from "./pool.js";

/**
 * Отказы фильтра перед отправкой анкеты (lib/individualScreening на сайте):
 * клиент со стоп-фактором (просрочка / арест счетов) и без подходящего залога
 * получает отказ, не оставив контактов. Здесь они копятся анонимно — для счётчика
 * в CRM и оценки экономии.
 */

export interface ScreeningDeclineInput {
  /** Случайный id браузера (без персональных данных) — чтобы не считать один и тот же отказ дважды. */
  visitorId: string | null;
  stopFactors: string[];
  reasons: string[];
}

/** Записывает отказ. Если этот же посетитель за последние 24 часа получил такой же отказ — повторно не пишем. */
export async function recordScreeningDecline(input: ScreeningDeclineInput): Promise<void> {
  const stopFactors = JSON.stringify(input.stopFactors);
  const reasons = JSON.stringify(input.reasons);
  await pool.query(
    `INSERT INTO screening_declines (visitor_id, stop_factors, reasons)
     SELECT $1::text, $2::jsonb, $3::jsonb
     WHERE $1::text IS NULL OR NOT EXISTS (
       SELECT 1 FROM screening_declines
       WHERE visitor_id = $1::text
         AND created_at > now() - interval '24 hours'
         AND stop_factors = $2::jsonb
         AND reasons = $3::jsonb
     )`,
    [input.visitorId, stopFactors, reasons]
  );
}

export interface ScreeningCount {
  label: string;
  count: number;
}

export interface ScreeningStats {
  total: number;
  last7Days: number;
  last30Days: number;
  last6Months: number;
  lastYear: number;
  /** Дата первого записанного отказа (счёт идёт с неё), ISO. null — отказов ещё не было. */
  since: string | null;
  stopFactors: ScreeningCount[];
  reasons: ScreeningCount[];
  /** Сколько стоит обработка одной заявки, ₽ (задаётся в CRM). 0 — не задано. */
  leadCost: number;
}

export const MAX_LEAD_COST = 1_000_000;

export async function getLeadCost(): Promise<number> {
  const r = await pool.query<{ value: string }>(`SELECT value FROM survey_settings WHERE key = 'leadCost'`);
  const n = Number(r.rows[0]?.value);
  return Number.isInteger(n) && n >= 0 && n <= MAX_LEAD_COST ? n : 0;
}

export async function setLeadCost(value: number): Promise<void> {
  await pool.query(
    `INSERT INTO survey_settings (key, value) VALUES ('leadCost', $1)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
    [String(value)]
  );
}

async function topCounts(column: "stop_factors" | "reasons"): Promise<ScreeningCount[]> {
  const r = await pool.query<{ label: string; count: string }>(
    `SELECT item AS label, COUNT(*) AS count
     FROM screening_declines, jsonb_array_elements_text(${column}) AS item
     GROUP BY item
     ORDER BY COUNT(*) DESC, item
     LIMIT 10`
  );
  return r.rows.map((row) => ({ label: row.label, count: Number(row.count) }));
}

export async function getScreeningStats(): Promise<ScreeningStats> {
  const totals = await pool.query<{
    total: string;
    d7: string;
    d30: string;
    m6: string;
    y1: string;
    since: Date | null;
  }>(
    `SELECT COUNT(*) AS total,
            COUNT(*) FILTER (WHERE created_at > now() - interval '7 days') AS d7,
            COUNT(*) FILTER (WHERE created_at > now() - interval '30 days') AS d30,
            COUNT(*) FILTER (WHERE created_at > now() - interval '6 months') AS m6,
            COUNT(*) FILTER (WHERE created_at > now() - interval '1 year') AS y1,
            MIN(created_at) AS since
     FROM screening_declines`
  );
  const row = totals.rows[0];
  const [stopFactors, reasons, leadCost] = await Promise.all([
    topCounts("stop_factors"),
    topCounts("reasons"),
    getLeadCost(),
  ]);
  return {
    total: Number(row?.total ?? 0),
    last7Days: Number(row?.d7 ?? 0),
    last30Days: Number(row?.d30 ?? 0),
    last6Months: Number(row?.m6 ?? 0),
    lastYear: Number(row?.y1 ?? 0),
    since: row?.since ? new Date(row.since).toISOString() : null,
    stopFactors,
    reasons,
    leadCost,
  };
}
