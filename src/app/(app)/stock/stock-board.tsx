"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Hourglass, Search, SlidersHorizontal, Send } from "lucide-react";
import type { ProductEx, Supplier } from "@/lib/queries";
import { fmtDaysLeft, fmtQty, fmtRate, LOW_DAYS, plural, stockStatus } from "@/lib/format";
import { quickUpdate } from "@/app/actions/stock";
import { SupplierChips } from "@/components/supplier-chips";
import { Modal } from "@/components/modal";
import { SubmitButton } from "@/components/client";
import { EmptyState, Notice, ProductThumb, StatusBadge } from "@/components/ui";

export function StockBoard({
  products,
  suppliers,
  initialSupplier,
  initialFilter,
}: {
  products: ProductEx[];
  suppliers: Supplier[];
  initialSupplier: number | null;
  initialFilter: "all" | "attention";
}) {
  const [supplier, setSupplier] = useState<number | null>(initialSupplier);
  const [filter, setFilter] = useState(initialFilter);
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<ProductEx | null>(null);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return products
      .map((p) => ({ ...p, status: stockStatus(p.stock, p.min_stock, p.days_left) }))
      .filter((p) => (supplier ? p.supplier_id === supplier : true))
      .filter((p) => (filter === "attention" ? p.status !== "ok" : true))
      .filter((p) => (needle ? p.name.toLowerCase().includes(needle) : true));
  }, [products, supplier, filter, q]);

  const attentionCount = products.filter((p) => stockStatus(p.stock, p.min_stock, p.days_left) !== "ok").length;
  const groups = suppliers
    .map((s) => ({ ...s, items: rows.filter((r) => r.supplier_id === s.id) }))
    .filter((g) => g.items.length);
  const supplierName = new Map(suppliers.map((s) => [s.id, s.name]));

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3 md:mb-6">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight md:text-[30px]">Остатки</h1>
          <p className="mt-1 text-[14px] text-muted">
            {products.length} {plural(products.length, "позиция", "позиции", "позиций")} · нажмите на карточку,
            чтобы поправить остаток или минимум
          </p>
        </div>
        <Link href="/order" className="btn-ghost">
          <Send size={16} /> Составить заявку
        </Link>
      </div>

      <div className="mb-4 flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          <div className="relative min-w-[200px] flex-1 sm:max-w-sm">
            <Search size={16} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-faint" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Поиск по названию"
              className="field pl-10"
              type="search"
            />
          </div>
          <div className="flex rounded-xl border border-line bg-panel-2 p-1">
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={`h-9 rounded-lg px-3 text-[13px] font-medium ${filter === "all" ? "bg-panel-3 text-ink" : "text-muted"}`}
            >
              Все
            </button>
            <button
              type="button"
              onClick={() => setFilter("attention")}
              className={`flex h-9 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium ${
                filter === "attention" ? "bg-panel-3 text-ink" : "text-muted"
              }`}
            >
              <SlidersHorizontal size={14} /> Требует внимания
              <span className="rounded-md bg-bad/20 px-1.5 text-[11px] text-[#ff9a9a] tabular-nums">
                {attentionCount}
              </span>
            </button>
          </div>
        </div>
        <SupplierChips suppliers={suppliers} value={supplier} onChange={setSupplier} />
      </div>

      {groups.length === 0 ? (
        <EmptyState icon={<Search size={20} />} title="Ничего не найдено" text="Попробуйте изменить фильтры." />
      ) : (
        <div className="flex flex-col gap-7">
          {groups.map((g) => (
            <section key={g.id}>
              <h2 className="mb-3 flex items-baseline gap-2 text-[15px] font-medium">
                {g.name}
                <span className="text-[13px] font-normal text-faint">{g.items.length}</span>
              </h2>
              <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
                {g.items.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => setEditing(p)}
                      className="card group flex h-full w-full flex-col p-3 text-left transition hover:border-line-2 hover:bg-panel-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <ProductThumb src={p.image} alt={p.name} size={64} className="bg-transparent" />
                        <StatusBadge status={p.status} compact />
                      </div>
                      <p className="mt-2 line-clamp-2 min-h-[2.5em] text-[14px] leading-tight">{p.name}</p>
                      <div className="mt-2 flex items-end justify-between gap-2">
                        <p className="text-[22px] leading-none font-semibold tracking-tight tabular-nums">
                          {fmtQty(p.stock)}
                          <span className="ml-1 text-[13px] font-normal text-muted">{p.unit}</span>
                        </p>
                        {p.days_left !== null && p.stock > 0 ? (
                          <p
                            title={`Расход ${fmtRate(p.rate ?? 0)} ${p.unit} в день`}
                            className={`flex items-center gap-1 text-[12px] tabular-nums ${
                              p.days_left < LOW_DAYS ? "text-warn" : "text-muted"
                            }`}
                          >
                            <Hourglass size={12} />
                            {fmtDaysLeft(p.days_left)}
                          </p>
                        ) : (
                          <p className="text-[12px] text-faint tabular-nums">
                            {p.min_stock > 0 ? `мин. ${fmtQty(p.min_stock)}` : "мин. —"}
                          </p>
                        )}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title="Остаток">
        {editing ? (
          <QuickEdit
            key={editing.id}
            product={editing}
            supplierName={supplierName.get(editing.supplier_id) ?? ""}
            onDone={() => setEditing(null)}
          />
        ) : null}
      </Modal>
    </div>
  );
}

function QuickEdit({
  product,
  supplierName,
  onDone,
}: {
  product: ProductEx;
  supplierName: string;
  onDone: () => void;
}) {
  const [state, action] = useActionState(quickUpdate, null);
  useEffect(() => {
    if (state?.ok) onDone();
  }, [state, onDone]);

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="product_id" value={product.id} />
      <div className="flex items-center gap-3">
        <ProductThumb src={product.image} alt={product.name} size={64} />
        <div>
          <p className="font-medium">{product.name}</p>
          <p className="text-[13px] text-muted">{supplierName}</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="qe-stock">
            Фактический остаток, {product.unit}
          </label>
          <input
            id="qe-stock"
            name="stock"
            className="field text-[18px] font-semibold tabular-nums"
            inputMode="decimal"
            defaultValue={fmtQty(product.stock).replace(/\s/g, "")}
            autoFocus
            onFocus={(e) => e.currentTarget.select()}
          />
        </div>
        <div>
          <label className="label" htmlFor="qe-min">
            Минимум, {product.unit}
          </label>
          <input
            id="qe-min"
            name="min_stock"
            className="field text-[18px] tabular-nums"
            inputMode="decimal"
            defaultValue={product.min_stock ? fmtQty(product.min_stock).replace(/\s/g, "") : ""}
            placeholder="0"
          />
        </div>
      </div>
      <ConsumptionStats product={product} />
      <p className="text-[12px] text-faint">
        «Мало» — когда остаток ниже минимума или по расходу его хватит меньше чем на {LOW_DAYS} дня.
      </p>
      {state?.error ? <Notice kind="error">{state.error}</Notice> : null}
      <SubmitButton className="btn-primary w-full" pendingText="Сохраняем…">
        Сохранить
      </SubmitButton>
    </form>
  );
}

function ConsumptionStats({ product: p }: { product: ProductEx }) {
  if (p.rate === null) {
    return (
      <div className="rounded-xl border border-line bg-panel-2 px-3.5 py-3 text-[13px] text-muted">
        Расход появится после двух пересчётов этой позиции с разницей хотя бы в сутки.
      </div>
    );
  }
  const cells = [
    { label: "Расход в день", value: `${fmtRate(p.rate)} ${p.unit}` },
    {
      label: "Хватит на",
      value: p.days_left === null ? "—" : fmtDaysLeft(p.days_left),
      warn: p.days_left !== null && p.days_left < LOW_DAYS,
    },
    { label: "Ушло за 7 дней", value: `${fmtQty(Math.round(p.used_7d * 10) / 10)} ${p.unit}` },
  ];
  return (
    <div className="grid grid-cols-3 divide-x divide-line rounded-xl border border-line bg-panel-2">
      {cells.map((c) => (
        <div key={c.label} className="px-3 py-2.5">
          <p className="text-[11px] text-faint">{c.label}</p>
          <p className={`mt-0.5 text-[15px] font-medium tabular-nums ${c.warn ? "text-warn" : ""}`}>{c.value}</p>
        </div>
      ))}
    </div>
  );
}
