import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { fetchScreeningStats, saveLeadCost } from "@/lib/adminApi";
import type { ScreeningStats } from "@/lib/adminApi";

const inputClass =
  "w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 pr-9 text-sm text-silver outline-none focus:border-gold/60";

const fmt = (n: number) => n.toLocaleString("ru-RU");
const parseAmount = (text: string) => Number(text.replace(/\s/g, ""));

/**
 * Счётчик отказов фильтра перед отправкой анкеты («стоп-факторы + нет подходящего залога»)
 * и оценка экономии: отказы × стоимость обработки одной заявки (её вводит владелец).
 */
export function ScreeningStatsCard() {
  const [stats, setStats] = useState<ScreeningStats | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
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

  if (loadError) return <p className="mb-5 text-sm text-rose-400">{loadError}</p>;
  if (!stats) return null;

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

  const periods = [
    { label: "За 7 дней", count: stats.last7Days },
    { label: "За 30 дней", count: stats.last30Days },
    { label: "Всего", count: stats.total },
  ];

  return (
    <section className="mb-5 rounded-2xl border border-white/10 bg-graphite/40 p-4 sm:mb-6 sm:p-5">
      <h2 className="text-[11px] font-bold tracking-wider text-gold uppercase">Отказы по стоп-факторам</h2>
      <p className="mt-1 text-xs leading-relaxed text-metal">
        Клиенты, которых фильтр остановил до отправки анкеты: есть просрочка или арест счетов, а подходящего залога
        нет.{since ? ` Счёт ведётся с ${since}.` : " Пока отказов не было."}
      </p>

      <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-3">
        {periods.map((p) => (
          <div key={p.label} className="rounded-xl border border-white/10 bg-black/20 px-3 py-3">
            <div className="text-xl font-semibold text-silver sm:text-2xl">{fmt(p.count)}</div>
            <div className="mt-0.5 text-[11px] text-metal sm:text-xs">{p.label}</div>
            {stats.leadCost > 0 && (
              <div className="mt-1.5 text-[11px] font-medium text-emerald-300 sm:text-xs">
                ≈ {fmt(p.count * stats.leadCost)} ₽
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="block">
          <span className="mb-1 block text-xs text-metal">Во сколько вам обходится одна заявка, ₽</span>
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
      <p className="mt-2 text-xs leading-relaxed text-metal">
        Экономия = число отказов × эта сумма. Считайте в неё время на звонок и разбор заявки плюс стоимость привлечения
        клиента (реклама). Оценка верхняя: не каждый из отказанных довёл бы анкету до отправки.
      </p>

      {stats.total > 0 && (
        <details className="mt-3 text-sm text-silver">
          <summary className="cursor-pointer text-xs text-gold">Из-за чего отказывали</summary>
          <div className="mt-2 grid gap-4 sm:grid-cols-2">
            <Breakdown title="Стоп-факторы клиента" items={stats.stopFactors} />
            <Breakdown title="Причины по недвижимости" items={stats.reasons} />
          </div>
        </details>
      )}
    </section>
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
