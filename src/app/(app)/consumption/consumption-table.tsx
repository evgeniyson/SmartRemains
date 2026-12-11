"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/icons";
import type { Supplier } from "@/lib/queries";
import { fmtDay, fmtDaysLeft, fmtQty, fmtRate, LOW_DAYS } from "@/lib/format";
import { SupplierChips } from "@/components/supplier-chips";
import { EmptyState, ProductThumb } from "@/components/ui";

export type ConsumptionRow = {
  id: number;
  supplier_id: number;
  name: string;
  unit: string;
  image: string | null;
  stock: number;
  rate: number | null;
  days_left: number | null;
  /** Расход по дням периода (null — пересчётов за период не было). */
  series: number[] | null;
  total: number | null;
};

type Sort = "days_left" | "name";

const SORTS: { id: Sort; label: string }[] = [
  { id: "days_left", label: "Скоро кончится" },
  { id: "name", label: "Как в каталоге" },
];

export function ConsumptionTable({
  rows,
  suppliers,
  days,
  today,
}: {
  rows: ConsumptionRow[];
  suppliers: Supplier[];
  days: string[];
  today: string;
}) {
  const [supplier, setSupplier] = useState<number | null>(null);
  const [sort, setSort] = useState<Sort>("days_left");
  const [q, setQ] = useState("");

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const r = rows
      .filter((x) => (supplier ? x.supplier_id === supplier : true))
      .filter((x) => (needle ? x.name.toLowerCase().includes(needle) : true));
    if (sort === "days_left") {
      return [...r].sort((a, b) => left(a) - left(b));
    }
    return r;
  }, [rows, supplier, sort, q]);

  const supplierName = new Map(suppliers.map((s) => [s.id, s.name]));

  return (
    <div>
      <div className="mb-3 flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          <div className="relative min-w-[200px] flex-1 sm:max-w-sm">
            <Icon name="search" size={16} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-faint" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Поиск по названию"
              className="field pl-10"
              type="search"
            />
          </div>
          <div className="scrollbar-none flex max-w-full overflow-x-auto rounded-[12px] border border-line bg-field p-1">
            {SORTS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSort(s.id)}
                className={`h-9 shrink-0 rounded-[9px] px-3 text-[13px] font-bold whitespace-nowrap ${
                  sort === s.id ? "bg-accent-soft text-accent-light ring-1 ring-accent-line" : "text-muted"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
        <SupplierChips suppliers={suppliers} value={supplier} onChange={setSupplier} />
      </div>

      {list.length === 0 ? (
        <EmptyState title="Ничего не нашли" text="Попробуйте другой запрос или сбросьте фильтры." action={<button type="button" className="btn-ghost" onClick={() => { setQ(""); setSupplier(null); }}>Сбросить фильтры</button>} />
      ) : (
        <div className="card overflow-hidden">
          <div className="hidden grid-cols-[minmax(0,1fr)_200px_110px_100px_96px] items-center gap-4 border-b border-line px-5 py-2.5 text-[12px] text-faint md:grid">
            <span>Позиция</span>
            <span>
              По дням · {fmtDay(days[0])} — {fmtDay(days[days.length - 1])}
            </span>
            <span className="text-right">Ушло за период</span>
            <span className="text-right">В день</span>
            <span className="text-right">Хватит на</span>
          </div>
          <ul className="divide-y divide-line">
            {list.map((r) => (
              <li
                key={r.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-3 py-3 md:grid-cols-[minmax(0,1fr)_200px_110px_100px_96px] md:gap-4 md:px-5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <ProductThumb src={r.image} alt={r.name} size={40} />
                  <div className="min-w-0">
                    <p className="truncate text-[14px]">{r.name}</p>
                    <p className="truncate text-[12px] text-faint">
                      {supplierName.get(r.supplier_id)} · есть {fmtQty(r.stock)} {r.unit}
                    </p>
                  </div>
                </div>

                {/* На телефоне: справа итог, ниже — график и показатели */}
                <div className="text-right md:order-3">
                  <Total row={r} />
                </div>

                <div className="col-span-2 md:order-2 md:col-span-1">
                  {r.series ? (
                    <Spark series={r.series} days={days} today={today} unit={r.unit} />
                  ) : (
                    <p className="text-[12px] text-faint">нет пересчётов за период</p>
                  )}
                </div>

                <div className="col-span-2 flex justify-between gap-4 text-[13px] md:contents">
                  <p className="text-muted tabular-nums md:order-4 md:text-right md:text-ink">
                    <span className="text-faint md:hidden">В день </span>
                    {r.rate !== null ? `${fmtRate(r.rate)} ${r.unit}` : "—"}
                  </p>
                  <p
                    className={`tabular-nums md:order-5 md:text-right ${
                      r.stock <= 0
                        ? "text-bad"
                        : r.days_left !== null && r.days_left < LOW_DAYS
                          ? "text-warn"
                          : "text-muted md:text-ink"
                    }`}
                  >
                    <span className="text-faint md:hidden">Хватит на </span>
                    {r.stock <= 0 ? "закончилось" : r.days_left !== null ? fmtDaysLeft(r.days_left) : "—"}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="mt-3 text-[12px] text-faint">
        Расход в день — среднее за последние 4 недели. Если после пересчёта товара оказалось больше, чем ожидалось
        (например, не внесли поставку), это показано синим со знаком «+».
      </p>
    </div>
  );
}

function left(r: ConsumptionRow) {
  if (r.stock <= 0) return -1;
  return r.days_left ?? Infinity;
}

function Total({ row: r }: { row: ConsumptionRow }) {
  if (r.total === null) return <p className="text-[14px] text-faint">—</p>;
  if (r.total < 0) {
    return (
      <p className="text-[14px] font-medium text-accent-light tabular-nums" title="Больше, чем ожидалось">
        +{fmtQty(-r.total)} <span className="text-[12px] font-normal">{r.unit}</span>
      </p>
    );
  }
  return (
    <p className="text-[15px] font-bold tabular-nums">
      {fmtQty(Math.round(r.total * 10) / 10)} <span className="text-[12px] font-normal text-muted">{r.unit}</span>
    </p>
  );
}

function Spark({ series, days, today, unit }: { series: number[]; days: string[]; today: string; unit: string }) {
  const max = Math.max(...series.map((v) => Math.abs(v)), 0.0001);
  return (
    <div className="flex h-8 items-end gap-[2px]" role="img" aria-label="Расход по дням">
      {series.map((v, i) => {
        const h = v === 0 ? 0 : Math.max(8, (Math.abs(v) / max) * 100);
        return (
          <div
            key={days[i]}
            title={`${fmtDay(days[i])}: ${v < 0 ? "+" + fmtQty(-v) : fmtQty(Math.round(v * 10) / 10)} ${unit}`}
            className="relative flex h-full flex-1 items-end rounded-[3px] bg-panel-3/50"
          >
            {h ? (
              <div
                className={`w-full rounded-[3px] ${v < 0 ? "bg-accent-light/60" : days[i] === today ? "bg-accent" : "bg-accent/70"}`}
                style={{ height: `${h}%` }}
              />
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
