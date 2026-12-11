"use client";

import { useMemo, useState } from "react";
import { Eraser, Wand2, Warehouse } from "lucide-react";
import { Icon } from "@/components/icons";
import type { ProductEx, Supplier } from "@/lib/queries";
import { fmtDaysLeft, fmtQty, fmtRate, plural, stockStatus } from "@/lib/format";
import { SupplierChips } from "@/components/supplier-chips";
import { ProductThumb, StatusBadge } from "@/components/ui";

function toInput(n: number) {
  return String(Math.round(n * 1000) / 1000).replace(".", ",");
}
const DEFAULT_DAYS = 3;

/**
 * На сколько дней заказывать по умолчанию: обычный промежуток между поставками
 * плюс день, пока заявка едет.
 */
function defaultDays(interval: number | undefined) {
  return interval ? Math.min(14, Math.max(1, Math.round(interval))) + 1 : DEFAULT_DAYS;
}

/** Сколько заказать: расход на N дней, но не меньше минимума, минус то, что уже есть. */
function suggest(p: ProductEx, days: number): number {
  const target = Math.max(p.rate ? p.rate * days : 0, p.min_stock);
  const need = target - Math.max(0, p.stock);
  return need > 0 ? Math.ceil(need - 1e-9) : 0;
}

function toNum(s: string | undefined) {
  if (!s) return 0;
  const n = Number(s.replace(",", ".").trim());
  return Number.isFinite(n) ? n : 0;
}

export function OrderBuilder({
  suppliers,
  products,
  intervals,
  initialSupplier,
}: {
  suppliers: Supplier[];
  products: ProductEx[];
  intervals: Record<number, number>;
  initialSupplier: number | null;
}) {
  const [supplier, setSupplier] = useState<number | null>(initialSupplier);
  const [days, setDays] = useState(() => defaultDays(initialSupplier ? intervals[initialSupplier] : undefined));
  const [vals, setVals] = useState<Record<number, string>>({});
  const [withEmpty, setWithEmpty] = useState(false);
  const [copied, setCopied] = useState(false);

  const list = useMemo(() => products.filter((p) => p.supplier_id === supplier), [products, supplier]);
  const supplierName = suppliers.find((s) => s.id === supplier)?.name ?? "";

  const text = useMemo(() => {
    const lines = list
      .filter((p) => withEmpty || toNum(vals[p.id]) > 0)
      .map((p) => {
        const n = toNum(vals[p.id]);
        return n > 0 ? `${p.name} - ${fmtQty(n)}` : `${p.name} -`;
      });
    return [supplierName, ...lines].join("\n");
  }, [list, vals, withEmpty, supplierName]);

  const filled = list.filter((p) => toNum(vals[p.id]) > 0).length;
  const suggestions = useMemo(() => new Map(list.map((p) => [p.id, suggest(p, days)])), [list, days]);
  const suggestCount = [...suggestions.values()].filter((n) => n > 0).length;
  const withRate = list.filter((p) => p.rate !== null).length;
  const interval = supplier ? intervals[supplier] : undefined;

  const fillSuggested = () =>
    setVals(
      Object.fromEntries(
        list.filter((p) => (suggestions.get(p.id) ?? 0) > 0).map((p) => [p.id, toInput(suggestions.get(p.id)!)]),
      ),
    );

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0">
        <div className="mb-3 flex flex-col gap-3">
          <SupplierChips
            suppliers={suppliers}
            value={supplier}
            onChange={(id) => {
              setSupplier(id);
              setVals({});
              setDays(defaultDays(id ? intervals[id] : undefined));
            }}
            allowAll={false}
          />
          <div className="card flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center md:px-4">
            <div className="flex items-center gap-3">
              <span className="text-[13px] text-muted">Запас на</span>
              <div className="flex items-center rounded-xl border border-line bg-panel-2">
                <button
                  type="button"
                  aria-label="Меньше дней"
                  onClick={() => setDays((d) => Math.max(1, d - 1))}
                  className="flex h-9 w-9 items-center justify-center text-muted hover:text-ink"
                >
                  <Icon name="minus" size={15} />
                </button>
                <span className="min-w-[64px] text-center text-[14px] font-medium tabular-nums">
                  {days} {plural(days, "день", "дня", "дней")}
                </span>
                <button
                  type="button"
                  aria-label="Больше дней"
                  onClick={() => setDays((d) => Math.min(30, d + 1))}
                  className="flex h-9 w-9 items-center justify-center text-muted hover:text-ink"
                >
                  <Icon name="plus" size={15} />
                </button>
              </div>
            </div>
            <p className="flex-1 text-[12px] leading-snug text-faint">
              {interval
                ? `Обычно привозят раз в ${fmtQty(Math.round(interval))} ${plural(Math.round(interval), "день", "дня", "дней")}, плюс день на доставку. `
                : ""}
              {withRate
                ? `Считаем по расходу за 4 недели (есть у ${withRate} из ${list.length}), но не меньше минимума.`
                : "Расход ещё не накопился — пока подбираем до минимума. Делайте пересчёт каждый день."}
            </p>
            <button
              type="button"
              className="btn-primary h-9 shrink-0 text-[13px]"
              onClick={fillSuggested}
              disabled={!suggestCount}
            >
              <Wand2 size={15} /> Подобрать{suggestCount ? ` (${suggestCount})` : ""}
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn-ghost h-9 text-[13px]"
              onClick={() => setVals(Object.fromEntries(list.map((p) => [p.id, p.stock > 0 ? toInput(p.stock) : ""])))}
              title="Подставить текущие остатки, чтобы отправить отчёт об остатках"
            >
              <Warehouse size={15} /> Подставить остатки
            </button>
            <button type="button" className="btn-ghost h-9 text-[13px]" onClick={() => setVals({})}>
              <Eraser size={15} /> Очистить
            </button>
          </div>
        </div>

        <div className="card overflow-hidden">
          <ul className="divide-y divide-line">
            {list.map((p) => {
              const v = vals[p.id] ?? "";
              const st = stockStatus(p.stock, p.min_stock, p.days_left);
              const sug = suggestions.get(p.id) ?? 0;
              return (
                <li key={p.id} className={`flex items-center gap-3 px-3 py-2.5 md:px-5 ${toNum(v) > 0 ? "bg-accent/[0.06]" : ""}`}>
                  <ProductThumb src={p.image} alt={p.name} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px]">{p.name}</p>
                    <p className="truncate text-[12px] text-faint tabular-nums">
                      есть {fmtQty(p.stock)} {p.unit}
                      {p.rate !== null ? ` · ${fmtRate(p.rate)}/дн` : ""}
                      {p.days_left !== null && p.stock > 0 ? ` · хватит ${fmtDaysLeft(p.days_left)}` : ""}
                      {p.rate === null && p.min_stock > 0 ? ` · мин. ${fmtQty(p.min_stock)}` : ""}
                    </p>
                  </div>
                  <div className="max-sm:hidden">{st !== "ok" ? <StatusBadge status={st} /> : null}</div>
                  <div className="relative w-[104px]">
                    <input
                      value={v}
                      onChange={(e) => setVals((s) => ({ ...s, [p.id]: e.target.value }))}
                      inputMode="decimal"
                      placeholder={sug > 0 ? toInput(sug) : "0"}
                      title={sug > 0 ? `Предлагаем ${toInput(sug)} ${p.unit}` : undefined}
                      aria-label={`Заказать: ${p.name}`}
                      className={`h-10 w-full rounded-[10px] border bg-field pr-9 pl-3 text-right text-[16px] font-bold tabular-nums outline-none focus:border-accent-light/70 focus:ring-2 focus:ring-accent/20 ${
                        toNum(v) > 0 ? "border-accent/50" : "border-line"
                      }`}
                    />
                    <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[12px] text-faint">
                      {p.unit}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-16 z-20 flex items-center gap-2 border-t border-line bg-panel/95 px-4 py-3 backdrop-blur xl:hidden">
        <p className="flex-1 text-[14px] text-muted">
          В заявке: <span className="text-ink tabular-nums">{filled}</span>
        </p>
        <button type="button" onClick={copy} className="btn-primary h-10" disabled={!filled && !withEmpty}>
          {copied ? <Icon name="check" size={16} /> : <Icon name="copy" size={16} />}
          {copied ? "Скопировано" : "Копировать"}
        </button>
      </div>

      <aside className="min-w-0 pb-24 xl:sticky xl:top-7 xl:self-start xl:pb-0">
        <div className="card p-4 md:p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[18px] font-bold tracking-[-0.025em]">Текст заявки</h2>
            <span className="text-[12px] text-faint tabular-nums">{filled} поз.</span>
          </div>
          <pre className="max-h-[50vh] min-h-[120px] overflow-auto rounded-xl border border-line bg-bg p-3.5 font-sans text-[14px] leading-relaxed whitespace-pre-wrap text-ink">
            {text}
          </pre>
          <label className="mt-3 flex cursor-pointer items-center gap-2.5 text-[13px] text-muted select-none">
            <input
              type="checkbox"
              checked={withEmpty}
              onChange={(e) => setWithEmpty(e.target.checked)}
              className="h-4 w-4 accent-accent"
            />
            Показывать пустые позиции (весь список, как раньше)
          </label>
          <button type="button" onClick={copy} className="btn-primary mt-4 w-full" disabled={!filled && !withEmpty}>
            {copied ? <Icon name="check" size={16} /> : <Icon name="copy" size={16} />}
            {copied ? "Скопировано" : "Копировать текст"}
          </button>
        </div>
      </aside>
    </div>
  );
}
