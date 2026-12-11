"use client";

import { useActionState, useEffect, useState } from "react";
import { Archive, ArchiveRestore } from "lucide-react";
import { Icon } from "@/components/icons";
import type { Product, Supplier } from "@/lib/queries";
import { fmtQty, UNITS } from "@/lib/format";
import { saveProduct, setProductArchived } from "@/app/actions/admin";
import { SupplierChips } from "@/components/supplier-chips";
import { Modal } from "@/components/modal";
import { SubmitButton } from "@/components/client";
import { Notice, PageHeader, ProductThumb } from "@/components/ui";

export function ProductsAdmin({ suppliers, products }: { suppliers: Supplier[]; products: Product[] }) {
  const [supplier, setSupplier] = useState<number | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState<Product | "new" | null>(null);

  const visible = products.filter(
    (p) => (supplier ? p.supplier_id === supplier : true) && (showArchived || !p.archived),
  );
  const archivedCount = products.filter((p) => p.archived).length;

  return (
    <div>
      <PageHeader
        eyebrow="Управление"
        title="Товары"
        subtitle="Названия, единицы измерения и минимальные остатки"
        actions={
          <button className="btn-primary" onClick={() => setEditing("new")}>
            <Icon name="plus" size={16} /> Добавить позицию
          </button>
        }
      />

      <div className="mb-4 flex flex-col gap-3">
        <SupplierChips suppliers={suppliers} value={supplier} onChange={setSupplier} />
        {archivedCount ? (
          <label className="flex cursor-pointer items-center gap-2.5 text-[13px] text-muted select-none">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => setShowArchived(e.target.checked)}
              className="h-4 w-4 accent-accent"
            />
            Показать скрытые ({archivedCount})
          </label>
        ) : null}
      </div>

      <div className="flex flex-col gap-6">
        {suppliers
          .map((s) => ({ ...s, items: visible.filter((p) => p.supplier_id === s.id) }))
          .filter((g) => g.items.length)
          .map((g) => (
            <section key={g.id}>
              <h2 className="mb-2.5 text-[16px] font-bold tracking-[-0.02em]">{g.name}</h2>
              <div className="card overflow-hidden">
                <ul className="divide-y divide-line">
                  {g.items.map((p) => (
                    <li key={p.id} className={`flex items-center gap-3 px-3 py-2 md:px-5 ${p.archived ? "opacity-50" : ""}`}>
                      <ProductThumb src={p.image} alt={p.name} size={40} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px]">
                          {p.name}
                          {p.archived ? <span className="ml-2 text-[12px] text-faint">скрыта</span> : null}
                        </p>
                        <p className="text-[12px] text-faint tabular-nums">
                          ед.: {p.unit} · мин.: {p.min_stock ? fmtQty(p.min_stock) : "—"} · на складе:{" "}
                          {fmtQty(p.stock)}
                        </p>
                      </div>
                      <button
                        className="btn h-9 w-9 px-0 text-muted hover:bg-panel-2 hover:text-ink"
                        onClick={() => setEditing(p)}
                        aria-label={`Изменить: ${p.name}`}
                        title="Изменить"
                      >
                        <Icon name="edit" size={15} />
                      </button>
                      <form action={setProductArchived}>
                        <input type="hidden" name="id" value={p.id} />
                        <input type="hidden" name="archived" value={p.archived ? "0" : "1"} />
                        <SubmitButton className="btn h-9 w-9 px-0 text-muted hover:bg-panel-2 hover:text-ink">
                          {p.archived ? (
                            <ArchiveRestore size={15} aria-label="Вернуть" />
                          ) : (
                            <Archive size={15} aria-label="Скрыть" />
                          )}
                        </SubmitButton>
                      </form>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          ))}
      </div>

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === "new" ? "Новая позиция" : "Изменить позицию"}
      >
        {editing !== null ? (
          <ProductForm
            key={editing === "new" ? "new" : editing.id}
            product={editing === "new" ? null : editing}
            suppliers={suppliers}
            defaultSupplier={supplier ?? suppliers[0]?.id}
            onDone={() => setEditing(null)}
          />
        ) : null}
      </Modal>
    </div>
  );
}

function ProductForm({
  product,
  suppliers,
  defaultSupplier,
  onDone,
}: {
  product: Product | null;
  suppliers: Supplier[];
  defaultSupplier?: number;
  onDone: () => void;
}) {
  const [state, action] = useActionState(saveProduct, null);
  useEffect(() => {
    if (state?.ok) onDone();
  }, [state, onDone]);

  return (
    <form action={action} className="flex flex-col gap-4">
      {product ? <input type="hidden" name="id" value={product.id} /> : null}
      <div>
        <label className="label" htmlFor="pf-name">
          Название (как в заявке)
        </label>
        <input id="pf-name" name="name" className="field" defaultValue={product?.name ?? ""} required autoFocus />
      </div>
      <div>
        <label className="label" htmlFor="pf-supplier">
          Поставщик
        </label>
        <select
          id="pf-supplier"
          name="supplier_id"
          className="field"
          defaultValue={product?.supplier_id ?? defaultSupplier}
        >
          {suppliers.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="pf-unit">
            Единица
          </label>
          <input
            id="pf-unit"
            name="unit"
            className="field"
            list="units"
            defaultValue={product?.unit ?? "шт"}
            maxLength={12}
          />
          <datalist id="units">
            {UNITS.map((u) => (
              <option key={u} value={u} />
            ))}
          </datalist>
        </div>
        <div>
          <label className="label" htmlFor="pf-min">
            Минимум
          </label>
          <input
            id="pf-min"
            name="min_stock"
            className="field"
            inputMode="decimal"
            defaultValue={product?.min_stock ? String(product.min_stock).replace(".", ",") : ""}
            placeholder="0"
          />
        </div>
      </div>
      {state?.error ? <Notice kind="error">{state.error}</Notice> : null}
      <SubmitButton className="btn-primary w-full" pendingText="Сохраняем…">
        {product ? "Сохранить" : "Добавить"}
      </SubmitButton>
    </form>
  );
}
