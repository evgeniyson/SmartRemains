"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { CopyCheck, Eraser } from "lucide-react";
import type { Product, Supplier } from "@/lib/queries";
import { fmtQty, plural } from "@/lib/format";
import { saveCount } from "@/app/actions/stock";
import { SupplierChips } from "@/components/supplier-chips";
import { SubmitButton } from "@/components/client";
import { Notice, ProductThumb } from "@/components/ui";

function toInput(n: number) {
  return String(Math.round(n * 1000) / 1000).replace(".", ",");
}

export function CountForm({
  suppliers,
  products,
  initialSupplier,
}: {
  suppliers: Supplier[];
  products: Product[];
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
        />
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn-ghost h-9 text-[13px]"
            onClick={() => setVals(Object.fromEntries(list.map((p) => [p.id, toInput(p.stock)])))}
          >
            <CopyCheck size={15} /> Подставить текущие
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
        <div className="grid grid-cols-[1fr_auto_auto] items-center gap-3 border-b border-line px-4 py-2.5 text-[12px] text-faint md:px-5">
          <span>Позиция</span>
          <span className="w-[72px] text-right">Было</span>
          <span className="w-[104px] text-right">Факт</span>
        </div>
        <ul className="divide-y divide-line">
          {list.map((p) => {
            const v = vals[p.id] ?? "";
            return (
              <li
                key={p.id}
                className={`grid grid-cols-[1fr_auto_auto] items-center gap-3 px-3 py-2.5 md:px-5 ${
                  v.trim() ? "bg-accent/[0.06]" : ""
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <ProductThumb src={p.image} alt={p.name} size={40} />
                  <p className="truncate text-[14px]">{p.name}</p>
                </div>
                <span className="w-[72px] text-right text-[14px] text-muted tabular-nums">
                  {fmtQty(p.stock)} <span className="text-[12px] text-faint">{p.unit}</span>
                </span>
                <div className="relative w-[104px]">
                  <input
                    name={`qty_${p.id}`}
                    value={v}
                    onChange={(e) => setVals((s) => ({ ...s, [p.id]: e.target.value }))}
                    inputMode="decimal"
                    placeholder="—"
                    aria-label={`Факт: ${p.name}`}
                    className={`h-10 w-full rounded-xl border bg-panel-2 pr-9 pl-3 text-right text-[16px] font-medium tabular-nums outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 ${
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
