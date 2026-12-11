"use client";

import { useActionState, useMemo, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/icons";
import type { Product, Supplier } from "@/lib/queries";
import { fmtQty, plural } from "@/lib/format";
import { saveDelivery } from "@/app/actions/deliveries";
import { SupplierChips } from "./supplier-chips";
import { localTodayIso, SubmitButton } from "./client";
import { Notice, ProductThumb } from "./ui";

type Initial = {
  id: number;
  supplier_id: number;
  delivered_on: string;
  note: string | null;
  items: { product_id: number; qty: number }[];
};

function toInput(n: number) {
  return String(Math.round(n * 1000) / 1000).replace(".", ",");
}

function toNum(s: string | undefined) {
  if (!s) return 0;
  const n = Number(s.replace(",", ".").trim());
  return Number.isFinite(n) ? n : 0;
}

export function DeliveryForm({
  suppliers,
  products,
  initial,
  initialSupplier,
}: {
  suppliers: Supplier[];
  products: Product[];
  initial?: Initial;
  initialSupplier?: number | null;
}) {
  const [state, action] = useActionState(saveDelivery, null);
  const [supplier, setSupplier] = useState<number | null>(
    initial?.supplier_id ?? initialSupplier ?? suppliers[0]?.id ?? null,
  );
  const [date, setDate] = useState(initial?.delivered_on ?? localTodayIso());
  const [qty, setQty] = useState<Record<number, string>>(() =>
    Object.fromEntries((initial?.items ?? []).map((i) => [i.product_id, toInput(i.qty)])),
  );

  // При редактировании в списке остаются все позиции этой поставки — даже удалённые
  // или перенесённые к другому поставщику, иначе при сохранении они бы тихо выпали.
  const initialIds = useMemo(() => new Set((initial?.items ?? []).map((i) => i.product_id)), [initial]);
  const list = useMemo(
    () =>
      products.filter(
        (p) =>
          (p.supplier_id === supplier && (!p.archived || qty[p.id])) ||
          (supplier === initial?.supplier_id && initialIds.has(p.id)),
      ),
    [products, supplier, qty, initial, initialIds],
  );
  const supplierName = new Map(suppliers.map((s) => [s.id, s.name]));
  const filled = list.filter((p) => toNum(qty[p.id]) > 0).length;

  const bump = (id: number, d: number) =>
    setQty((s) => {
      const next = Math.max(0, Math.round((toNum(s[id]) + d) * 1000) / 1000);
      return { ...s, [id]: next ? toInput(next) : "" };
    });

  return (
    <form action={action} className="pb-24 lg:pb-0">
      {initial ? <input type="hidden" name="id" value={initial.id} /> : null}
      <input type="hidden" name="supplier_id" value={supplier ?? ""} />

      <div className="card mb-3 flex flex-col gap-4 p-4 md:p-5">
        <div>
          <p className="label">Поставщик</p>
          {initial ? (
            <p className="text-[16px] font-bold">{suppliers.find((s) => s.id === supplier)?.name}</p>
          ) : (
            <SupplierChips suppliers={suppliers} value={supplier} onChange={setSupplier} allowAll={false} />
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-[200px_1fr]">
          <div>
            <label className="label" htmlFor="delivered_on">
              Дата поставки
            </label>
            <input
              id="delivered_on"
              name="delivered_on"
              type="date"
              className="field"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="label" htmlFor="note">
              Комментарий
            </label>
            <input
              id="note"
              name="note"
              className="field"
              defaultValue={initial?.note ?? ""}
              placeholder="Например: номер накладной, недовоз"
              maxLength={500}
            />
          </div>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-line px-4 py-3 md:px-5">
          <p className="text-[14px] font-bold">Что привезли</p>
          <p className="text-[13px] text-muted">Пустые строки не сохраняются</p>
        </div>
        <ul className="divide-y divide-line">
          {list.map((p) => {
            const v = qty[p.id] ?? "";
            const active = toNum(v) > 0;
            return (
              <li key={p.id} className={`flex items-center gap-3 px-3 py-2.5 md:px-5 ${active ? "bg-accent/[0.06]" : ""}`}>
                <ProductThumb src={p.image} alt={p.name} size={44} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px]">{p.name}</p>
                  <p className="text-[12px] text-faint tabular-nums">
                    на складе {fmtQty(p.stock)} {p.unit}
                    {p.archived ? " · удалена из каталога" : ""}
                    {!p.archived && p.supplier_id !== supplier ? ` · теперь у «${supplierName.get(p.supplier_id)}»` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => bump(p.id, -1)}
                    className="hidden h-10 w-10 items-center justify-center rounded-xl border border-line bg-panel-2 text-muted hover:text-ink sm:flex"
                    aria-label={`Уменьшить: ${p.name}`}
                  >
                    <Icon name="minus" size={16} />
                  </button>
                  <div className="relative">
                    <input
                      name={`qty_${p.id}`}
                      value={v}
                      onChange={(e) => setQty((s) => ({ ...s, [p.id]: e.target.value }))}
                      inputMode="decimal"
                      placeholder="0"
                      aria-label={`Количество: ${p.name}`}
                      className={`h-10 w-[92px] rounded-[10px] border bg-field pr-9 pl-3 text-right text-[16px] font-bold tabular-nums outline-none focus:border-accent-light/70 focus:ring-2 focus:ring-accent/20 ${
                        active ? "border-accent/50" : "border-line"
                      }`}
                    />
                    <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[12px] text-faint">
                      {p.unit}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => bump(p.id, 1)}
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-panel-2 text-muted hover:text-ink"
                    aria-label={`Добавить: ${p.name}`}
                  >
                    <Icon name="plus" size={16} />
                  </button>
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
              Заполнено: <span className="text-ink tabular-nums">{filled}</span>{" "}
              {plural(filled, "позиция", "позиции", "позиций")}
            </p>
            <Link href="/deliveries" className="btn-ghost max-sm:hidden">
              Отмена
            </Link>
            <SubmitButton disabled={!supplier || filled === 0} pendingText="Сохраняем…">
              {initial ? "Сохранить изменения" : "Сохранить поставку"}
            </SubmitButton>
          </div>
        </div>
      </div>
    </form>
  );
}
