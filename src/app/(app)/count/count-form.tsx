"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { Eraser } from "lucide-react";
import { Icon } from "@/components/icons";
import type { Product, Supplier, SupplierCount } from "@/lib/queries";
import { fmtQty, parseQty, plural } from "@/lib/format";
import { saveCount } from "@/app/actions/stock";
import { SupplierChips } from "@/components/supplier-chips";
import { LocalTime, SubmitButton } from "@/components/client";
import { Notice, ProductThumb } from "@/components/ui";

function toInput(n: number) {
  return String(Math.round(n * 1000) / 1000).replace(".", ",");
}

export function CountForm({
  suppliers,
  products,
  counts,
  initialSupplier,
}: {
  suppliers: Supplier[];
  products: Product[];
  counts: SupplierCount[];
  initialSupplier: number | null;
}) {
  const [state, action] = useActionState(saveCount, null);
  const [supplier, setSupplier] = useState<number | null>(initialSupplier);
  const [vals, setVals] = useState<Record<number, string>>({});

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (state?.ok) setVals({});
  }, [state]);

  const list = useMemo(() => products.filter((p) => p.supplier_id === supplier), [products, supplier]);
  const filled = list.filter((p) => (vals[p.id] ?? "").trim() !== "").length;
  const due = useMemo(
    () => new Set(counts.filter((c) => c.days_ago === null || c.days_ago > 0).map((c) => c.supplier_id)),
    [counts],
  );
  const last = counts.find((c) => c.supplier_id === supplier);

  return (
    <form action={action} className="pb-24 lg:pb-0">
      <div className="mb-3 flex flex-col gap-3">
        <SupplierChips
          suppliers={suppliers}
          value={supplier}
          onChange={(id) => {
            setSupplier(id);
            setVals({});
          }}
          allowAll={false}
          dots={due}
        />
        <p className="flex items-start gap-1.5 text-[13px] text-muted">
          {last?.last_at ? (
            last.days_ago === 0 ? (
              <>
                <Icon name="check" size={14} className="mt-[3px] shrink-0 text-good" />
                <span>
                  Уже пересчитано: <LocalTime iso={last.last_at} relative />
                  {last.user_name ? `, ${last.user_name}` : ""}
                </span>
              </>
            ) : (
              <>
                <Icon name="history" size={14} className="mt-[3px] shrink-0 text-warn" />
                <span>
                  Последний пересчёт: <LocalTime iso={last.last_at} relative />
                  {last.user_name ? `, ${last.user_name}` : ""}
                </span>
              </>
            )
          ) : (
            <>
              <Icon name="history" size={14} className="mt-[3px] shrink-0 text-faint" />
              <span>Этого поставщика ещё не пересчитывали — первый пересчёт станет точкой отсчёта.</span>
            </>
          )}
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn-ghost h-9 text-[13px]"
            onClick={() => setVals(Object.fromEntries(list.map((p) => [p.id, toInput(p.stock)])))}
          >
            <Icon name="copy" size={15} /> Подставить текущие
          </button>
          <button type="button" className="btn-ghost h-9 text-[13px]" onClick={() => setVals({})}>
            <Eraser size={15} /> Очистить
          </button>
        </div>
      </div>

      {state?.ok ? (
        <div className="mb-3">
          <Notice kind="ok">{state.message}</Notice>
        </div>
      ) : null}

      <div className="card overflow-hidden">
        <div className="grid grid-cols-[1fr_auto_auto] items-center gap-2 border-b border-line px-3 py-2.5 text-[12px] text-faint sm:gap-3 md:px-5">
          <span>Позиция</span>
          <span className="w-[60px] text-right sm:w-[72px]">Было</span>
          <span className="w-[96px] text-right sm:w-[104px]">Факт</span>
        </div>
        <ul className="divide-y divide-line">
          {list.map((p) => {
            const v = vals[p.id] ?? "";
            const n = parseQty(v);
            const diff = n === null || Number.isNaN(n) ? null : Math.round((p.stock - n) * 1000) / 1000;
            return (
              <li
                key={p.id}
                className={`grid grid-cols-[1fr_auto_auto] items-center gap-2 px-3 py-2.5 sm:gap-3 md:px-5 ${
                  v.trim() ? "bg-accent/[0.06]" : ""
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                  <ProductThumb src={p.image} alt={p.name} size={40} />
                  <div className="min-w-0">
                    <p className="line-clamp-2 text-[14px] leading-snug break-words">{p.name}</p>
                    {diff !== null && diff !== 0 ? (
                      <p
                        className={`truncate text-[12px] tabular-nums ${diff > 0 ? "text-muted" : "text-accent-light"}`}
                        title={diff > 0 ? undefined : "Больше, чем ожидалось — возможно, не внесена поставка"}
                      >
                        {diff > 0 ? `ушло ${fmtQty(diff)}` : `+${fmtQty(-diff)}`} {p.unit}
                      </p>
                    ) : null}
                  </div>
                </div>
                <span className="w-[60px] text-right text-[14px] text-muted tabular-nums sm:w-[72px]">
                  {fmtQty(p.stock)} <span className="text-[12px] text-faint">{p.unit}</span>
                </span>
                <div className="relative w-[96px] sm:w-[104px]">
                  <input
                    name={`qty_${p.id}`}
                    value={v}
                    onChange={(e) => setVals((s) => ({ ...s, [p.id]: e.target.value }))}
                    inputMode="decimal"
                    placeholder="—"
                    aria-label={`Факт: ${p.name}`}
                    className={`h-10 w-full rounded-[10px] border bg-field pr-9 pl-3 text-right text-[16px] font-bold tabular-nums outline-none focus:border-accent-light/70 focus:ring-2 focus:ring-accent/20 ${
                      v.trim() ? "border-accent/50" : "border-line"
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

      <div className="fixed inset-x-0 bottom-16 z-20 border-t border-line bg-panel/95 px-4 py-3 backdrop-blur lg:static lg:mt-3 lg:rounded-[18px] lg:border lg:px-5">
        <div className="mx-auto flex max-w-[1400px] flex-col gap-2">
          {state?.error ? <Notice kind="error">{state.error}</Notice> : null}
          <div className="flex items-center gap-3">
            <p className="flex-1 text-[14px] text-muted">
              Заполнено: <span className="text-ink tabular-nums">{filled}</span> из {list.length}{" "}
              {plural(list.length, "позиции", "позиций", "позиций")}
            </p>
            <SubmitButton disabled={filled === 0} pendingText="Сохраняем…">
              Сохранить пересчёт
            </SubmitButton>
          </div>
        </div>
      </div>
    </form>
  );
}
