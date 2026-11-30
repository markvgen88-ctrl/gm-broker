import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { fetchScreeningStats, saveLeadCost } from "@/lib/adminApi";
import type { ScreeningStats } from "@/lib/adminApi";
import { cn } from "@/lib/utils";

const inputClass =
  "w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 pr-9 text-sm text-silver outline-none focus:border-gold/60";

const fmt = (n: number) => n.toLocaleString("ru-RU");
const parseAmount = (text: string) => Number(text.replace(/\s/g, ""));

type PeriodKey = "7d" | "30d" | "6m" | "1y";

const PERIODS: { key: PeriodKey; label: string; count: (s: ScreeningStats) => number }[] = [
  { key: "7d", label: "7 дней", count: (s) => s.last7Days },
  { key: "30d", label: "30 дней", count: (s) => s.last30Days },
  { key: "6m", label: "6 месяцев", count: (s) => s.last6Months },
  { key: "1y", label: "1 год", count: (s) => s.lastYear },
];

/**
 * Маленький счётчик отказов фильтра перед отправкой анкеты («стоп-факторы + нет подходящего
 * залога»). Слева от числа — меню из трёх полосок для выбора периода. Рядом — примерная экономия
 * (отказы × стоимость обработки одной заявки, которую вводит владелец в блоке «Подробнее»).
 */
export function ScreeningStatsCard() {
  const [stats, setStats] = useState<ScreeningStats | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [period, setPeriod] = useState<PeriodKey>("30d");
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const [costText, setCostText] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchScreeningStats()
      .then((s) => {
        if (cancelled) return;
        setStats(s);
        setCostText(s.leadCost > 0 ? fmt(s.leadCost) : "");
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : "Не удалось загрузить счётчик");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Закрываем выпадающий список по клику снаружи и по Esc.
  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  if (loadError) return <p className="mb-5 text-sm text-rose-400">{loadError}</p>;
  if (!stats) return null;

  const current = PERIODS.find((p) => p.key === period) ?? PERIODS[1];
  const count = current.count(stats);

  const cost = parseAmount(costText);
  const costValid = costText.trim() === "" || (Number.isInteger(cost) && cost >= 0);
  const costNumber = costText.trim() === "" ? 0 : cost;
  const dirty = costValid && costNumber !== stats.leadCost;

  const handleSave = async () => {
    if (!costValid) return;
    setSaving(true);
    setSaveError(null);
    try {
      const s = await saveLeadCost(costNumber);
      setStats(s);
      setCostText(s.leadCost > 0 ? fmt(s.leadCost) : "");
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Не удалось сохранить");
    } finally {
      setSaving(false);
    }
  };

  const since = stats.since
    ? new Intl.DateTimeFormat("ru-RU", { dateStyle: "long", timeZone: "Europe/Moscow" }).format(new Date(stats.since))
    : null;

  return (
    <div className="mb-5 sm:mb-6">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <div ref={menuRef} className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Выбрать период"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            className="flex h-7 w-7 flex-col items-center justify-center gap-[3px] rounded-md border border-white/10 transition-colors hover:border-gold/50"
          >
            <span className="h-[2px] w-3 rounded bg-silver" />
            <span className="h-[2px] w-3 rounded bg-silver" />
            <span className="h-[2px] w-3 rounded bg-silver" />
          </button>
          {menuOpen && (
            <ul
              role="menu"
              className="absolute left-0 z-20 mt-1 min-w-[9rem] overflow-hidden rounded-lg border border-white/10 bg-graphite py-1 shadow-lg"
            >
              {PERIODS.map((p) => (
                <li key={p.key} role="none">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setPeriod(p.key);
                      setMenuOpen(false);
                    }}
                    className={cn(
                      "block w-full px-3 py-1.5 text-left text-sm transition-colors hover:bg-white/5",
                      p.key === period ? "text-gold" : "text-silver"
                    )}
                  >
                    {p.label}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <span
          className="rounded-md border border-white/10 bg-black/20 px-2 py-0.5 text-sm font-semibold text-silver"
          title="Отказы фильтра: есть просрочка или арест счетов, а подходящего залога нет"
        >
          {fmt(count)}
        </span>
        <span className="text-xs text-metal">отказов по стоп-факторам за {current.label}</span>
        {stats.leadCost > 0 && (
          <span className="text-xs font-medium text-emerald-300">≈ {fmt(count * stats.leadCost)} ₽ экономии</span>
        )}
      </div>

      <details className="mt-2 text-xs text-metal">
        <summary className="cursor-pointer text-gold">Подробнее и стоимость заявки</summary>
        <div className="mt-3 max-w-xl rounded-xl border border-white/10 bg-graphite/40 p-3 sm:p-4">
          <p className="leading-relaxed">
            Клиенты, которых фильтр остановил до отправки анкеты.
            {since ? ` Счёт ведётся с ${since}.` : " Пока отказов не было."} Всего за всё время: {fmt(stats.total)}.
          </p>

          <div className="mt-3 flex flex-wrap items-end gap-3">
            <label className="block">
              <span className="mb-1 block">Во сколько вам обходится одна заявка, ₽</span>
              <span className="relative block w-52">
                <input
                  type="text"
                  inputMode="numeric"
                  value={costText}
                  onChange={(e) => {
                    setCostText(e.target.value);
                    setSaveError(null);
                  }}
                  onBlur={() => costValid && costText.trim() !== "" && setCostText(fmt(cost))}
                  className={inputClass}
                  placeholder="например, 1 500"
                />
                <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm font-medium text-gold">
                  ₽
                </span>
              </span>
            </label>
            <Button variant="primary" size="sm" onClick={handleSave} disabled={saving || !dirty}>
              {saving ? "Сохраняем…" : "Сохранить"}
            </Button>
            {saveError && <span className="text-sm text-rose-400">{saveError}</span>}
          </div>
          {!costValid && <p className="mt-2 text-sm text-rose-400">Введите целое число, 0 или больше.</p>}
          <p className="mt-2 leading-relaxed">
            Экономия = число отказов × эта сумма. Считайте в неё время на звонок и разбор заявки плюс стоимость
            привлечения клиента (реклама). Оценка верхняя: не каждый из отказанных довёл бы анкету до отправки.
          </p>

          {stats.total > 0 && (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Breakdown title="Стоп-факторы клиента" items={stats.stopFactors} />
              <Breakdown title="Причины по недвижимости" items={stats.reasons} />
            </div>
          )}
        </div>
      </details>
    </div>
  );
}

function Breakdown({ title, items }: { title: string; items: { label: string; count: number }[] }) {
  return (
    <div>
      <div className="mb-1.5 text-[11px] font-bold tracking-wider text-metal uppercase">{title}</div>
      <ul className="space-y-1 text-xs text-silver">
        {items.map((i) => (
          <li key={i.label} className="flex justify-between gap-3">
            <span>{i.label.charAt(0).toUpperCase() + i.label.slice(1)}</span>
            <span className="shrink-0 text-metal">{fmt(i.count)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
